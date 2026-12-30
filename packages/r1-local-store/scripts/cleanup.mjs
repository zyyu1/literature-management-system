// FIX-1 item 7(b): teardown helpers for the browser and mutation scripts. Chrome keeps helper processes alive for a moment after the main
// process is killed and they still write into the profile, so a single rmSync could fail with ENOTEMPTY. Wait for the exit, then retry.
import fs from 'node:fs';
const RETRY = new Set(['ENOTEMPTY', 'EBUSY', 'EPERM', 'EMFILE', 'ENFILE', 'EACCES']);
export async function stopChrome(chrome, timeoutMs = 5000) {
  if (!chrome || chrome.exitCode !== null || chrome.signalCode !== null) return;
  const exited = new Promise((resolve) => chrome.once('exit', resolve));
  chrome.kill('SIGKILL');
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}
// rm -rf with retry; a directory that still cannot be removed after every attempt is reported on stderr and never fails the run.
export async function removeTree(directory, { attempts = 40, delayMs = 250 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { fs.rmSync(directory, { recursive: true, force: true }); return true; }
    catch (error) {
      if (!RETRY.has(error.code)) throw error;
      if (attempt === attempts) { console.error('CLEANUP_LEFTOVER ' + error.code + ' ' + directory); return false; }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return false;
}
