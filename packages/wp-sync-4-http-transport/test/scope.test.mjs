import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkImports } from '../scripts/import-audit.mjs';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();

test('S4-09 network imports are restricted to the permitted files', () => {
  assert.deepEqual(checkImports(fileURLToPath(new URL('..', import.meta.url))), []);
});
