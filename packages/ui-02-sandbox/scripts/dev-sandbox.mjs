import { startSandbox } from '../src/sandbox.mjs';

try {
  const count = process.argv[2] === undefined ? 2 : Number(process.argv[2]);
  const sandbox = await startSandbox({ devices: count });
  for (const { name, gateway } of sandbox.devices) console.log(name + ' ' + gateway.origin + '/');
} catch (error) {
  console.error('UI-2 sandbox could not start');
  const message = typeof error?.message === 'string' ? error.message : '';
  const fixture = /fixture.*(?:byte|SHA|frozen)/i.test(message);
  const bind = ['EADDRINUSE', 'EACCES', 'EADDRNOTAVAIL'].includes(error?.code);
  console.error(fixture
    ? 'reason: fixture bytes differ (check LF line endings: git config core.autocrlf false)'
    : bind ? 'reason: port/bind refused' : 'reason: sandbox configuration or initialization failed');
  process.exitCode = 1;
}
