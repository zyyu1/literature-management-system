import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';
import { checkImports } from '../scripts/import-audit.mjs';

assertPlatformEgressPrecondition();

test('S6-05 network and subprocess import boundaries are enforced', () => {
  assert.deepEqual(checkImports(fileURLToPath(new URL('..', import.meta.url))), []);
});
