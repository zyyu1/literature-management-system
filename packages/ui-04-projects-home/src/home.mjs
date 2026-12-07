import { readFile } from 'node:fs/promises';
import { createGuardedR1Server } from '../../wp-03-guarded-r1-writes/src/server.mjs';
import { parseFrozenFixtures } from '../../wp-03-guarded-r1-writes/src/fixtures.mjs';
import { createProjectsGateway } from './gateway.mjs';
import { createResearchNoteServer } from '../../wp-04-research-notes-r1/src/server.mjs';
import { parseLiteratureOverlay } from '../../wp-03-guarded-r1-writes/src/fixtures.mjs';

const fixture = (path) => readFile(new URL('../../../docs/handoffs/' + path, import.meta.url));

export async function startProjectsHome() {
  const [wp01Raw, wp02Raw, ui04Raw, ui05Raw] = await Promise.all([
    fixture('WP-01/fixtures/wp01.v1.json'), fixture('WP-02/fixtures/wp02.v1.json'),
    fixture('UI-4/fixtures/ui04.v1.json'),
    fixture('UI-5/fixtures/ui05.v1.json'),
  ]);
  const { wp01 } = parseFrozenFixtures({ wp01Raw, wp02Raw, ui04Raw });
  const projectServer = createGuardedR1Server({ wp01Raw, wp02Raw, ui04Raw, ui05Raw });
  const extraPapers = parseLiteratureOverlay(ui05Raw).papers.map((paper) => ({
    ...paper, synthetic: true, ownerId: 'owner_synth_001', libraryType: 'user', libraryId: 'fakeLib01', note: null,
  }));
  const noteServer = createResearchNoteServer({ wp01Raw, wp02Raw, extraPapers });
  let gateway;
  try {
    await projectServer.listen();
    await noteServer.listen();
    gateway = await createProjectsGateway({ projectServer, noteServer, appOrigin: wp01.environment.frontendOrigin });
    return {
      origin: gateway.origin,
      projectServer,
      noteServer,
      gateway,
      async close() { await gateway.close(); await projectServer.close(); await noteServer.close(); },
    };
  } catch (error) {
    await gateway?.close();
    await projectServer.close();
    await noteServer.close();
    throw error;
  }
}
