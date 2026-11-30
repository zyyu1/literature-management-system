// WP-SYNC-3 saved-version Markdown export (DESIGN §2).
//
// The export is the WP-04 saved-version export: this module imports `buildResearchNoteMarkdown` and
// `exportFilename` from `wp-04-research-notes-r1/src/export.mjs` and never copies or re-implements
// them. Paper metadata (title, creators, year, DOI, itemKey) comes from the frozen WP-02 fixture
// catalog built by `createCatalog()`; the note fields come from the single readable saved head that
// the NoteService resolved. Export is pure: it reads the frozen fixture once, renders, and never
// writes, dispatches or changes any state.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  buildResearchNoteMarkdown, exportFilename,
} from '../../wp-04-research-notes-r1/src/export.mjs';
import { createCatalog, paperKey } from '../../wp-02-project-paper-read/src/catalog.mjs';
import { normaliseTuple } from './note-id.mjs';

/** Frozen WP-02 fixture, read-only, relative to this module (no absolute path, no network). */
export const WP02_FIXTURE_URL = new URL('../../../docs/handoffs/WP-02/fixtures/wp02.v1.json', import.meta.url);
export const WP02_FIXTURE_PATH = fileURLToPath(WP02_FIXTURE_URL);

export class ExportError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'ExportError';
    this.code = code;
    this.details = details;
  }
}

function fail(code, message, details = {}) {
  throw new ExportError(code, message, details);
}

/**
 * Load and validate the frozen WP-02 fixture as a read-only catalog. The fixture is synthetic
 * (`privacy.realCredentialsPresent === false`, …); `createCatalog` is the WP-02 gate.
 */
export function loadFrozenCatalog(fixturePath = WP02_FIXTURE_PATH) {
  let bytes;
  try {
    bytes = fs.readFileSync(fixturePath);
  } catch (error) {
    fail('NOTE_METADATA_UNAVAILABLE', 'the frozen WP-02 fixture could not be read', {
      cause: error.code ?? 'READ_FAILED',
    });
  }
  let parsed;
  try {
    parsed = JSON.parse(bytes.toString('utf8'));
  } catch {
    fail('NOTE_METADATA_UNAVAILABLE', 'the frozen WP-02 fixture is not JSON');
  }
  try {
    return createCatalog(parsed);
  } catch (error) {
    fail('NOTE_METADATA_UNAVAILABLE', `the frozen WP-02 fixture was rejected by the WP-02 catalog (${error.message})`);
  }
}

/**
 * Immutable paper metadata for one canonical tuple from a WP-02 catalog, or `null` when the catalog
 * does not contain that paper. The tuple is validated with the WP-02 regexes first.
 */
export function paperMetadataFor(catalog, tuple) {
  if (catalog === null || typeof catalog !== 'object' || !(catalog.papers instanceof Map)) {
    fail('NOTE_METADATA_UNAVAILABLE', 'a WP-02 catalog is required to resolve paper metadata');
  }
  const paper = normaliseTuple(tuple);
  const entry = catalog.papers.get(
    paperKey(paper.ownerScope, paper.libraryType, paper.libraryId, paper.itemKey),
  );
  if (entry === undefined || entry === null) return null;
  return Object.freeze({
    title: entry.title,
    creators: Object.freeze([...entry.creators]),
    year: entry.year,
    doi: entry.doi,
    itemKey: entry.itemKey,
    tuple: Object.freeze([entry.ownerScope, entry.libraryType, entry.libraryId, entry.itemKey]),
  });
}

/**
 * Render one saved note version exactly as the WP-04 renderer renders the same metadata and fields.
 * Returns `{filename, markdown}`; the UTF-8 bytes of `markdown` are the export body.
 */
export function renderSavedNote({ metadata, fields } = {}) {
  if (metadata === null || typeof metadata !== 'object') {
    fail('NOTE_METADATA_UNAVAILABLE', 'paper metadata is required to render a saved note');
  }
  const markdown = buildResearchNoteMarkdown({
    title: metadata.title,
    creators: metadata.creators,
    year: metadata.year,
    doi: metadata.doi,
    fields,
  });
  return Object.freeze({
    filename: exportFilename(metadata.title, metadata.itemKey),
    markdown,
  });
}
