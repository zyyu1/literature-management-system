import { createCatalog, paperKey } from '../../wp-02-project-paper-read/src/catalog.mjs';

export function extraPaperCatalog(fixture, extraPapers) {
  if (extraPapers === undefined) return null;
  if (!Array.isArray(extraPapers)) throw new Error('UNSAFE_CONFIG: extraPapers must be an array');
  const keys = new Set(fixture.papers.map((p) => paperKey(p.ownerId, p.libraryType, p.libraryId, p.itemKey)));
  const allowed = ['ownerId', 'libraryType', 'libraryId', 'itemKey', 'title', 'creators', 'year', 'doi', 'readingStatus', 'note', 'synthetic'];
  const additions = extraPapers.map((paper) => {
    if (!paper || Object.keys(paper).some((key) => !allowed.includes(key)) || paper.synthetic !== true ||
        paper.ownerId !== 'owner_synth_001' || paper.libraryId !== 'fakeLib01' ||
        !/^XLIST[0-9]{3}$/.test(paper.itemKey) || paper.libraryType !== 'user' ||
        paper.note !== null || typeof paper.title !== 'string' || !Array.isArray(paper.creators) ||
        !paper.creators.every((name) => typeof name === 'string') ||
        !(paper.year === null || Number.isSafeInteger(paper.year)) ||
        !(paper.doi === null || typeof paper.doi === 'string') ||
        !['To Read', 'Reading', 'Read'].includes(paper.readingStatus)) throw new Error('UNSAFE_CONFIG: invalid synthetic extra paper');
    const key = paperKey(paper.ownerId, paper.libraryType, paper.libraryId, paper.itemKey);
    if (keys.has(key)) throw new Error('UNSAFE_CONFIG: duplicate extra paper');
    keys.add(key);
    return paper;
  });
  return createCatalog({ ...fixture, papers: [...fixture.papers, ...additions] });
}
