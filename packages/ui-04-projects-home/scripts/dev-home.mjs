import { startProjectsHome } from '../src/home.mjs';

try {
  const home = await startProjectsHome();
  console.log(home.origin + '/');
  const stop = async () => { await home.close(); process.exit(); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch {
  console.error('Projects Home could not start');
  process.exitCode = 1;
}
