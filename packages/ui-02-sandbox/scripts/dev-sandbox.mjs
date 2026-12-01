import { startSandbox } from '../src/sandbox.mjs';

try {
  const count = process.argv[2] === undefined ? 2 : Number(process.argv[2]);
  const sandbox = await startSandbox({ devices: count });
  for (const { name, gateway } of sandbox.devices) console.log(name + ' ' + gateway.origin + '/');
} catch {
  console.error('UI-2 sandbox could not start');
  process.exitCode = 1;
}
