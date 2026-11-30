import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertPlatformEgressPrecondition } from '../../wp-01-synthetic-auth-api/support/platform-precondition.mjs';

assertPlatformEgressPrecondition();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = 'ui-01-note-conflict';
const MODEL = 'src/model/conflict-model.mjs';
const STATUS = 'src/model/status-model.mjs';
const API = 'src/api/client.mjs';
const SERVER = 'scripts/serve-demo.mjs';
const MAPPING = 'U1-01 digest-based field mapping, ordered versions and nonselectable versions';
const CHOICES = 'U1-02 explicit choices and byte-for-byte manual edits';
const LOAD = 'U1-03 basedOn, both-deletes and unloaded/failed version gate';
const GET = 'U1-06 POST has CSRF and same-origin credentials, with no automatic retry';
const LABELS = 'U1-05 every A1 state has visible text and an accessible announcement';
const STATIC = 'U1-08 serves only loopback, with CSP and traversal refusal';
const MUTANTS = [
  ['preselect', MODEL, 'let choices = new Map();', "let choices = new Map(FIELDS.map((field) => [field, {type:'version', revision: versions[0].revision}]));", 'model', CHOICES, 'U1_NOT_PRESELECTED'],
  ['choose-delete', MODEL, "if (!getVersion(revision)?.readable || !loaded(revision)) throw new Error('Version cannot be selected');", '', 'model', MAPPING, 'U1_DELETE_REFUSED'],
  ['drop-head', MODEL, 'basedOn: versions.map(({ revision }) => revision)', 'basedOn: versions.slice(1).map(({ revision }) => revision)', 'model', LOAD, 'U1_EXACT_HEAD_SET'],
  ['normalise-manual', MODEL, "choose(field, { type: 'manual', text });", "choose(field, { type: 'manual', text: text.replace(/\\r\\n?/g, '\\n') });", 'model', CHOICES, 'U1_MANUAL_BYTES'],
  ['keep-gone-choice', MODEL, '        choices.delete(field);', '', 'model', 'U1-04 412 reload retains surviving choices, clears gone ones and leaves new ones unchosen', 'U1_CLEAR_GONE'],
  ['retry-post', API, 'const response = await fetch(target, {', "const run = method === 'POST' ? (...args) => fetch(...args).catch(() => fetch(...args)) : fetch;\n      const response = await run(target, {", 'api', GET, 'U1_POST_NO_RETRY'],
  ['local-is-synced', STATUS, "state === 'pending') key = 'saved-local';", "state === 'pending') key = 'idle-synced';", 'model', LABELS, 'U1_STATUS_TEXT'],
  ['missing-status-text', STATUS, 'const text = strings[descriptor.label];', "const text = '';", 'model', LABELS, 'U1_STATUS_TEXT'],
  ['no-csrf', API, "headers['X-CSRF-Token'] = csrf;", '', 'api', GET, 'U1_CSRF_HEADER'],
  ['wide-bind', SERVER, "const HOST = '127.0.0.1';", "const HOST = '0.0.0.0';", 'static', STATIC, 'U1_BIND_LOOPBACK'],
  ['allow-traversal', SERVER, "if (path.split('/').some((part) => part.startsWith('.'))) return null;", "path = path.replace(/^\\/demo\\/\\.\\.\\//, '/');", 'static', STATIC, 'U1_TRAVERSAL'],
  ['enable-incomplete', MODEL, 'canResolve() { return completeness().length === 0; }', 'canResolve() { return true; }', 'model', CHOICES, 'U1_INCOMPLETE_DISABLED'],
  ['ignore-digests', MODEL, 'const digests = versions.map((version) => version.digests?.[field]);', 'const digests = versions.map(() => "");', 'model', MAPPING, 'U1_DIGEST_DIFF'],
  ['allow-unloaded', MODEL, '    if (versions.some((version) => version.readable && !loaded(version.revision))) return [...FIELDS];\n', '', 'model', LOAD, 'U1_LOADING_BLOCKS'],
  ['disable-response-cap', API, 'if (size > MAX_RESPONSE_BYTES)', 'if (false)', 'api', 'U1-06 response cap and truncated JSON fail closed', 'U1_RESPONSE_CAP'],
];

const scratch = mkdtempSync(join(tmpdir(), 'ui1-mutants-'));
try {
  const packages = join(scratch, 'packages');
  const target = join(packages, pkg);
  mkdirSync(packages);
  cpSync(join(root, 'packages', pkg), target, { recursive: true });
  for (const name of ['wp-01-synthetic-auth-api', 'wp-04-research-notes-r1']) {
    symlinkSync(join(root, 'packages', name), join(packages, name), 'dir');
  }
  for (const [name, file, before, after, group, label, diagnostic] of MUTANTS) {
    const path = join(target, file);
    const input = readFileSync(join(root, 'packages', pkg, file), 'utf8');
    assert.equal(input.split(before).length, 2, name + ' edit must match once');
    writeFileSync(path, input.replace(before, () => after));
    try {
      const args = ['--test', '--test-concurrency=1', '--test-name-pattern=^' + label + '$', 'test/' + group + '.test.mjs'];
      const result = spawnSync(process.execPath, args, { cwd: target, encoding: 'utf8', timeout: 8000 });
      const output = result.stdout + result.stderr;
      assert.ifError(result.error);
      assert.equal(result.status, 1, name + ': ' + output);
      assert.ok(output.split('\n').some((line) => /^not ok \d+ - /.test(line) && line.endsWith(label)), name + ': ' + output);
      assert.ok(output.includes('# fail 1') && output.includes(diagnostic), name + ': ' + output);
      const patchSha256 = createHash('sha256').update(JSON.stringify({ file, before, after })).digest('hex');
      console.log('MUTANT=KILLED ' + name + ' exit=1 patchSha256=' + patchSha256 + ' test=' + label + ' assertion=' + diagnostic);
    } finally { writeFileSync(path, input); }
  }
  console.log('MUTATION_SUMMARY killed=' + MUTANTS.length + '/' + MUTANTS.length);
} finally { rmSync(scratch, { recursive: true, force: true }); }
