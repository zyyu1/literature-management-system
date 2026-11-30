import { EventEmitter } from 'node:events';
import { PassThrough, Writable } from 'node:stream';

export function fakePowerShell() {
  const calls = [];
  const entries = new Map();
  const faults = [];
  const absent = () => ({ ok: false, code: 'KEYCHAIN_NOT_FOUND' });
  function launch(executable, args, options) {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    const parts = [];
    let finished = false;
    let ready = false;
    const call = { executable, args: [...args], env: { ...options.env }, windowsHide: options.windowsHide };
    calls.push(call);
    function close(code) {
      if (finished) return;
      finished = true;
      child.stdout.end();
      child.stderr.end();
      queueMicrotask(() => child.emit('close', code));
    }
    child.kill = () => { close(null); return true; };
    child.stdin = new Writable({
      write(chunk, encoding, callback) {
        if (ready) {
          parts.push(Buffer.from(chunk));
          callback();
          return;
        }
        const source = chunk.toString('utf8');
        call.source = source;
        if (!source.includes('LMS_PIPE_READY') || !source.includes('OpenStandardInput')) {
          close(7);
          callback();
          return;
        }
        ready = true;
        callback();
        queueMicrotask(() => child.stderr.write('LMS_PIPE_READY\r\n'));
      },
      final(callback) {
        const input = Buffer.concat(parts).toString('utf8');
        try {
          if (!/^[^\r\n]+\r\n$/.test(input)) throw new Error();
          const row = JSON.parse(input);
          call.request = row;
          const fault = faults.shift();
          if (fault?.kind === 'hang') return callback();
          if (fault?.kind === 'error') {
            child.stderr.write(fault.value ?? '');
            close(7);
            return callback();
          }
          if (fault?.kind === 'stderr') child.stderr.write(fault.value);
          if (fault?.kind === 'raw' || fault?.kind === 'stderr') {
            child.stdout.write(fault.output ?? '{"ok":true}\r\n');
            close(0);
            return callback();
          }
          const target = row.target?.toLowerCase();
          let reply;
          switch (row.op) {
            case 'get': {
              const entry = entries.get(target);
              reply = entry ? { ok: true, user64: entry.user64, secret64: entry.secret64 } : absent();
              break;
            }
            case 'set':
              entries.set(target, row);
              reply = { ok: true };
              break;
            case 'delete':
              reply = entries.delete(target) ? { ok: true } : absent();
              break;
            case 'list':
              reply = { ok: true, targets: [...entries.values()]
                .map((entry) => entry.target).filter((name) => name.toLowerCase().startsWith(row.prefix.toLowerCase())) };
              break;
            default:
              close(7);
              return callback();
          }
          child.stdout.write(JSON.stringify(reply) + '\r\n');
          close(0);
        } catch {
          close(7);
        }
        callback();
      },
    });
    return child;
  }
  return { calls, launch, fault(value) { faults.push(value); } };
}
