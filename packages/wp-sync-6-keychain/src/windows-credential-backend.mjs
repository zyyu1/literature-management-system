import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { win32 } from 'node:path';
import { scopeKeychain, validateCredential } from './keychain.mjs';
import { KeychainError } from './targets.mjs';

const ARGS = Object.freeze(['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '-']);
const MAX_OUTPUT = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 15_000;
const READY = 'LMS_PIPE_READY\r\n';

// The child opens stdin for data before signaling readiness. No request becomes PowerShell source.
const SCRIPT = String.raw`
& {
$ErrorActionPreference = 'Stop'
try {
$source = @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public static class LMSCredentialApi {
    const uint Generic = 1;
    const uint LocalMachine = 2;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Credential {
        public uint Flags;
        public uint Type;
        [MarshalAs(UnmanagedType.LPWStr)] public string TargetName;
        [MarshalAs(UnmanagedType.LPWStr)] public string Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public uint BlobSize;
        public IntPtr Blob;
        public uint Persist;
        public uint AttributeCount;
        public IntPtr Attributes;
        [MarshalAs(UnmanagedType.LPWStr)] public string TargetAlias;
        [MarshalAs(UnmanagedType.LPWStr)] public string UserName;
    }

    [DllImport("advapi32.dll", EntryPoint = "CredReadW", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool ReadCredential(string target, uint type, uint flags, out IntPtr pointer);
    [DllImport("advapi32.dll", EntryPoint = "CredWriteW", ExactSpelling = true, SetLastError = true)]
    static extern bool WriteCredential(ref Credential credential, uint flags);
    [DllImport("advapi32.dll", EntryPoint = "CredDeleteW", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool DeleteCredential(string target, uint type, uint flags);
    [DllImport("advapi32.dll", EntryPoint = "CredEnumerateW", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool EnumerateCredentials(string filter, uint flags, out int count, out IntPtr pointers);
    [DllImport("advapi32.dll", ExactSpelling = true)]
    static extern void CredFree(IntPtr pointer);

    public static string[] Get(string target) {
        IntPtr pointer;
        if (!ReadCredential(target, Generic, 0, out pointer)) {
            int error = Marshal.GetLastWin32Error();
            if (error == 1168) return null;
            throw new Win32Exception(error);
        }
        try {
            var item = (Credential)Marshal.PtrToStructure(pointer, typeof(Credential));
            if (item.BlobSize > 2048) throw new InvalidOperationException();
            byte[] secret = new byte[item.BlobSize];
            try {
                Marshal.Copy(item.Blob, secret, 0, secret.Length);
                return new string[] {
                    Convert.ToBase64String(Encoding.UTF8.GetBytes(item.UserName ?? "")),
                    Convert.ToBase64String(secret)
                };
            } finally { Array.Clear(secret, 0, secret.Length); }
        } finally { CredFree(pointer); }
    }

    public static void Set(string target, string user64, string secret64) {
        byte[] secret = Convert.FromBase64String(secret64);
        IntPtr blob = IntPtr.Zero;
        try {
            blob = Marshal.AllocHGlobal(secret.Length);
            Marshal.Copy(secret, 0, blob, secret.Length);
            var item = new Credential {
                Type = Generic,
                TargetName = target,
                UserName = Encoding.UTF8.GetString(Convert.FromBase64String(user64)),
                Blob = blob,
                BlobSize = (uint)secret.Length,
                Persist = LocalMachine
            };
            if (!WriteCredential(ref item, 0)) throw new Win32Exception(Marshal.GetLastWin32Error());
        } finally {
            Array.Clear(secret, 0, secret.Length);
            if (blob != IntPtr.Zero) {
                for (int i = 0; i < secret.Length; i++) Marshal.WriteByte(blob, i, 0);
                Marshal.FreeHGlobal(blob);
            }
        }
    }

    public static bool Delete(string target) {
        if (DeleteCredential(target, Generic, 0)) return true;
        int error = Marshal.GetLastWin32Error();
        if (error == 1168) return false;
        throw new Win32Exception(error);
    }

    public static string[] List(string prefix) {
        int count;
        IntPtr pointers;
        if (!EnumerateCredentials(prefix + "*", 0, out count, out pointers)) {
            int error = Marshal.GetLastWin32Error();
            if (error == 1168) return new string[0];
            throw new Win32Exception(error);
        }
        try {
            var targets = new List<string>();
            for (int i = 0; i < count; i++) {
                var pointer = Marshal.ReadIntPtr(pointers, i * IntPtr.Size);
                var item = (Credential)Marshal.PtrToStructure(pointer, typeof(Credential));
                if (item.Type == Generic && item.TargetName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) {
                    targets.Add(item.TargetName);
                }
            }
            return targets.ToArray();
        } finally { CredFree(pointers); }
    }
}
'@
Add-Type -TypeDefinition $source
$reader = New-Object System.IO.StreamReader ([Console]::OpenStandardInput())
[Console]::Error.WriteLine('LMS_PIPE_READY')
[Console]::Error.Flush()
$request = ConvertFrom-Json -InputObject $reader.ReadLine()
switch ($request.op) {
  'get' {
    $value = [LMSCredentialApi]::Get($request.target)
    if ($null -eq $value) { $reply = @{ok=$false; code='KEYCHAIN_NOT_FOUND'} }
    else { $reply = @{ok=$true; user64=$value[0]; secret64=$value[1]} }
  }
  'set' {
    [LMSCredentialApi]::Set($request.target, $request.user64, $request.secret64)
    $reply = @{ok=$true}
  }
  'delete' {
    if ([LMSCredentialApi]::Delete($request.target)) { $reply = @{ok=$true} }
    else { $reply = @{ok=$false; code='KEYCHAIN_NOT_FOUND'} }
  }
  'list' {
    $reply = @{ok=$true; targets=@([LMSCredentialApi]::List($request.prefix))}
  }
  default { exit 1 }
}
[Console]::WriteLine((ConvertTo-Json -InputObject $reply -Compress))
exit 0
} catch {
exit 1
}
}
`;

function requestChild(launch, executable, env, request, timeoutMs, maxOutputBytes) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = launch(executable, ARGS, { windowsHide: true, env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch {
      reject(new KeychainError('KEYCHAIN_EXIT'));
      return;
    }
    const chunks = [];
    let outputSize = 0;
    let ready = false;
    let greeting = '';
    let unexpectedStderr = false;
    let done = false;
    const timer = setTimeout(() => fail('KEYCHAIN_TIMEOUT'), timeoutMs);

    function fail(code) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { child.kill(); } catch { /* The process may have exited already. */ }
      reject(new KeychainError(code));
    }
    function collect(chunk, isStderr) {
      if (done) return;
      outputSize += chunk.length;
      if (outputSize > maxOutputBytes) return fail('KEYCHAIN_BAD_OUTPUT');
      if (!isStderr) {
        chunks.push(chunk);
      } else if (ready || unexpectedStderr) {
        unexpectedStderr = true;
      } else {
        greeting += chunk.toString('ascii');
        if (greeting === READY) {
          ready = true;
          try {
            child.stdin.end(JSON.stringify(request) + '\r\n', 'utf8');
          } catch {
            fail('KEYCHAIN_EXIT');
          }
        } else if (!READY.startsWith(greeting)) {
          unexpectedStderr = true;
        }
      }
    }

    child.stdout.on('data', (chunk) => collect(chunk, false));
    child.stderr.on('data', (chunk) => collect(chunk, true));
    child.on('error', () => fail('KEYCHAIN_EXIT'));
    child.stdin.on('error', () => fail('KEYCHAIN_EXIT'));
    child.on('close', (code) => {
      if (done) return;
      if (code !== 0) return fail('KEYCHAIN_EXIT');
      if (!ready || unexpectedStderr) return fail('KEYCHAIN_BAD_OUTPUT');
      let row;
      try {
        const input = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
        if (!/^[^\r\n]+\r?\n?$/.test(input)) throw new Error();
        row = JSON.parse(input);
      } catch {
        return fail('KEYCHAIN_BAD_OUTPUT');
      }
      done = true;
      clearTimeout(timer);
      resolve(row);
    });
    try {
      child.stdin.write(SCRIPT.replace(/\r?\n/g, '\r\n') + '\r\n', 'utf8');
    } catch {
      fail('KEYCHAIN_EXIT');
    }
  });
}

function hasKeys(record, keys) {
  return record !== null && typeof record === 'object' && !Array.isArray(record) &&
    Object.keys(record).length === keys.length && keys.every((key) => Object.hasOwn(record, key));
}

function decode64(encoded) {
  if (typeof encoded !== 'string') throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function createWindowsKeychain({
  scope = 'production', platform = process.platform, systemRoot = process.env.SystemRoot,
  launch = spawn, timeoutMs = DEFAULT_TIMEOUT_MS, maxOutputBytes = MAX_OUTPUT,
} = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > DEFAULT_TIMEOUT_MS ||
      !Number.isSafeInteger(maxOutputBytes) || maxOutputBytes < 1 || maxOutputBytes > MAX_OUTPUT) {
    throw new KeychainError('KEYCHAIN_LIMIT');
  }
  const temp = tmpdir();

  async function send(request) {
    if (platform !== 'win32') throw new KeychainError('KEYCHAIN_UNSUPPORTED_PLATFORM');
    if (typeof systemRoot !== 'string' || !/^[A-Za-z]:\\[^*?"<>|\x00-\x1f]+$/.test(systemRoot) ||
        systemRoot.split('\\').some((segment) => segment === '..' || segment === '.')) {
      throw new KeychainError('KEYCHAIN_EXIT');
    }
    const executable = win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const reply = await requestChild(launch, executable, { SystemRoot: systemRoot, WINDIR: systemRoot, TEMP: temp, TMP: temp },
      request, timeoutMs, maxOutputBytes);
    if (hasKeys(reply, ['ok', 'code']) && reply.ok === false && reply.code === 'KEYCHAIN_NOT_FOUND') {
      throw new KeychainError('KEYCHAIN_NOT_FOUND');
    }
    if (!reply || reply.ok !== true) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
    return reply;
  }

  return scopeKeychain(scope, {
    async get(target) {
      let reply;
      try {
        reply = await send({ op: 'get', target });
      } catch (error) {
        if (error.code === 'KEYCHAIN_NOT_FOUND') return null;
        throw error;
      }
      if (!hasKeys(reply, ['ok', 'user64', 'secret64'])) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
      try {
        return validateCredential({ user: decode64(reply.user64), secret: decode64(reply.secret64) });
      } catch {
        throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
      }
    },
    async set(target, { user, secret }) {
      const reply = await send({
        op: 'set', target, user64: Buffer.from(user).toString('base64'), secret64: Buffer.from(secret).toString('base64'),
      });
      if (!hasKeys(reply, ['ok'])) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
    },
    async delete(target) {
      try {
        const reply = await send({ op: 'delete', target });
        if (!hasKeys(reply, ['ok'])) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
        return true;
      } catch (error) {
        if (error.code === 'KEYCHAIN_NOT_FOUND') return false;
        throw error;
      }
    },
    async list(prefix) {
      const reply = await send({ op: 'list', prefix });
      if (!hasKeys(reply, ['ok', 'targets']) || !Array.isArray(reply.targets)) throw new KeychainError('KEYCHAIN_BAD_OUTPUT');
      return reply.targets;
    },
  });
}
