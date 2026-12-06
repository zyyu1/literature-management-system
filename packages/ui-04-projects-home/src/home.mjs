import { readFile } from 'node:fs/promises';
import { createGuardedR1Server } from '../../wp-03-guarded-r1-writes/src/server.mjs';
import { parseFrozenFixtures } from '../../wp-03-guarded-r1-writes/src/fixtures.mjs';
import { createProjectsGateway } from './gateway.mjs';

const fixture = (path) => readFile(new URL('../../../docs/handoffs/' + path, import.meta.url));

export async function startProjectsHome() {
  const [wp01Raw, wp02Raw, ui04Raw, ui05Raw] = await Promise.all([
    fixture('WP-01/fixtures/wp01.v1.json'), fixture('WP-02/fixtures/wp02.v1.json'),
    fixture('UI-4/fixtures/ui04.v1.json'),
    fixture('UI-5/fixtures/ui05.v1.json'),
  ]);
  const { wp01 } = parseFrozenFixtures({ wp01Raw, wp02Raw, ui04Raw });
  const projectServer = createGuardedR1Server({ wp01Raw, wp02Raw, ui04Raw, ui05Raw });
  let gateway;
  try {
    await projectServer.listen();
    gateway = await createProjectsGateway({ projectServer, appOrigin: wp01.environment.frontendOrigin });
    return {
      origin: gateway.origin,
      projectServer,
      gateway,
      async close() { await gateway.close(); await projectServer.close(); },
    };
  } catch (error) {
    await gateway?.close();
    await projectServer.close();
    throw error;
  }
}
