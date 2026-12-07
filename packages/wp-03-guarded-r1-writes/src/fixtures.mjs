// WP-03-R1 frozen-fixture intake (LOCAL_SYNTHETIC_ONLY). Pure: no filesystem, no network.
// The two WP-01/WP-02 fixtures are accepted ONLY as raw bytes that match their frozen byte length
// and SHA-256. Anything else fails closed before any model state exists. Parsed fixture objects are
// cloned into one WP-03 model; the fixture files themselves are never written.
import { createHash } from 'node:crypto';

export const WP01_FIXTURE_BYTES = 4573;
export const WP01_FIXTURE_SHA256 = '86c47a5a6ad48cc4f14dc492c64cfd2412885ece462740fc00b96d60a604be65';
export const WP02_FIXTURE_BYTES = 4989;
export const WP02_FIXTURE_SHA256 = 'c4fc68afb0a1660c109c4af24620ff17279161d8e3b8e02cdf286d3e060bf888';
export const WP01_FIXTURE_SCHEMA = 'WP01-SYNTHETIC-v1.0.0';
export const WP02_FIXTURE_SCHEMA = 'WP02-SYNTHETIC-v1.0.0';
export const UI04_FIXTURE_BYTES = 729;
export const UI04_FIXTURE_SHA256 = '553bda7db28cc21f177085d272c940dbbf18c05285461cf4e134b445801b0484';
export const UI04_FIXTURE_SCHEMA = 'UI04-SYNTHETIC-v1.0.0';
export const UI05_FIXTURE_SHA256 = '80504eb2ec4bd8a53173341d169599111f07582f861504a47dd8543694c81b35';

export function parseLiteratureOverlay(raw) {
  guardedBytes('UI-5', raw, 1986, UI05_FIXTURE_SHA256);
  const overlay = JSON.parse(raw.toString('utf8'));
  if (overlay.schema !== 'UI05-SYNTHETIC-v1.0.0') throw new Error('UNSAFE_CONFIG: UI-5 overlay schema');
  return overlay;
}

function guardedBytes(label, raw, size, sha) {
  if (!Buffer.isBuffer(raw)) {
    throw new Error(`UNSAFE_CONFIG: ${label} fixture must be supplied as raw bytes`);
  }
  if (raw.length !== size) {
    throw new Error(`UNSAFE_CONFIG: ${label} fixture byte length is not the frozen ${size}`);
  }
  const got = createHash('sha256').update(raw).digest('hex');
  if (got !== sha) {
    throw new Error(`UNSAFE_CONFIG: ${label} fixture SHA-256 is not the frozen oracle`);
  }
  return got;
}

// Returns the parsed fixtures plus their proven byte length / digest. Raw-byte verification happens
// BEFORE JSON.parse, so a tampered fixture is never interpreted.
export function parseFrozenFixtures(input) {
  const { wp01Raw, wp02Raw, ui04Raw } = input || {};
  const wp01Sha = guardedBytes('WP-01', wp01Raw, WP01_FIXTURE_BYTES, WP01_FIXTURE_SHA256);
  const wp02Sha = guardedBytes('WP-02', wp02Raw, WP02_FIXTURE_BYTES, WP02_FIXTURE_SHA256);
  const ui04Sha = guardedBytes('UI-4', ui04Raw, UI04_FIXTURE_BYTES, UI04_FIXTURE_SHA256);
  let wp01;
  let wp02;
  let ui04;
  try {
    wp01 = JSON.parse(wp01Raw.toString('utf8'));
    wp02 = JSON.parse(wp02Raw.toString('utf8'));
    ui04 = JSON.parse(ui04Raw.toString('utf8'));
  } catch {
    throw new Error('UNSAFE_CONFIG: frozen fixture is not JSON');
  }
  if (!wp01 || wp01.fixtureSchemaVersion !== WP01_FIXTURE_SCHEMA) {
    throw new Error('UNSAFE_CONFIG: WP-01 fixture schema is not the frozen synthetic schema');
  }
  if (!wp02 || wp02.fixtureSchemaVersion !== WP02_FIXTURE_SCHEMA) {
    throw new Error('UNSAFE_CONFIG: WP-02 fixture schema is not the frozen synthetic schema');
  }
  if (!wp02.dependsOn || wp02.dependsOn.wp01Sha256 !== WP01_FIXTURE_SHA256) {
    throw new Error('UNSAFE_CONFIG: WP-02 fixture does not reference the frozen WP-01 fixture');
  }
  if (!ui04 || ui04.fixtureSchemaVersion !== UI04_FIXTURE_SCHEMA ||
      ui04.privacy?.realDataPresent !== false || ui04.privacy?.allowedNetwork !== 'loopback-only' ||
      !Array.isArray(ui04.projects)) {
    throw new Error('UNSAFE_CONFIG: UI-4 overlay is not the frozen synthetic schema');
  }
  if (wp01.environment?.mode !== 'LOCAL_SYNTHETIC_ONLY' || wp01.environment?.provider !== 'FAKE_ONLY'
    || wp01.environment?.bindHost !== '127.0.0.1' || wp01.environment?.port !== 0) {
    throw new Error('UNSAFE_CONFIG: WP-01 fixture environment is not the synthetic loopback mode');
  }
  for (const [label, f] of [['WP-01', wp01], ['WP-02', wp02]]) {
    const p = f.privacy || {};
    if (p.realCredentialsPresent || p.pdfBytesPresent || p.zoteroIdentifiersReal) {
      throw new Error(`UNSAFE_CONFIG: ${label} fixture claims real data`);
    }
    if (p.allowedNetwork !== undefined && p.allowedNetwork !== 'loopback-only') {
      throw new Error(`UNSAFE_CONFIG: ${label} fixture allows a non-loopback network`);
    }
  }
  if (!Array.isArray(wp01.principals) || !Array.isArray(wp01.sessions) || !Array.isArray(wp02.projects)
    || !Array.isArray(wp02.papers) || !Array.isArray(wp02.associations)) {
    throw new Error('UNSAFE_CONFIG: frozen fixture collections are missing');
  }
  const overlay = new Map();
  const isIsoTimestamp = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
  for (const row of ui04.projects) {
    if (!row || typeof row.id !== 'string' || typeof row.description !== 'string' || overlay.has(row.id) ||
        !isIsoTimestamp(row.createdAt) || !isIsoTimestamp(row.updatedAt) || row.createdAt > row.updatedAt) {
      throw new Error('UNSAFE_CONFIG: UI-4 overlay contains invalid Project metadata');
    }
    overlay.set(row.id, row);
  }
  const projectIds = new Set(wp02.projects.map((project) => project.id));
  if (overlay.size !== projectIds.size || [...projectIds].some((id) => !overlay.has(id)) ||
      [...overlay.keys()].some((id) => !projectIds.has(id))) {
    throw new Error('UNSAFE_CONFIG: UI-4 overlay Project identities do not match WP-02');
  }
  return {
    wp01,
    wp02,
    ui04,
    verified: {
      wp01: { bytes: WP01_FIXTURE_BYTES, sha256: wp01Sha },
      wp02: { bytes: WP02_FIXTURE_BYTES, sha256: wp02Sha },
      ui04: { bytes: UI04_FIXTURE_BYTES, sha256: ui04Sha },
    },
  };
}
