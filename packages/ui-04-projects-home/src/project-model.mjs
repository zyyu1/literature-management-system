const collator = new Intl.Collator('zh-CN', { sensitivity: 'base', numeric: true });

export const SORT_KEYS = Object.freeze(['updatedAt', 'name', 'createdAt']);

export function chooseProjectFocus({ action, control, heading, create, filter }) {
  if (action === 'create') return create ?? heading ?? filter;
  return control ?? heading ?? filter;
}
export const SORT_DIRECTIONS = Object.freeze(['asc', 'desc']);
export const PROJECT_STATES = Object.freeze(['active', 'archived', 'all']);

export function normalizedSearch(value) {
  return String(value ?? '').normalize('NFC').toLocaleLowerCase('und');
}

export function filterProjects(projects, { query = '', state = 'active' } = {}) {
  if (!PROJECT_STATES.includes(state)) throw new RangeError('Invalid Project state filter');
  const needle = normalizedSearch(query).trim();
  return projects.filter((project) => {
    const stateMatch = state === 'all' || (state === 'archived' ? project.archived : !project.archived);
    const textMatch = !needle || normalizedSearch(project.name).includes(needle) ||
      normalizedSearch(project.description).includes(needle);
    return stateMatch && textMatch;
  });
}

const idOrder = (a, b) => String(a.id).localeCompare(String(b.id), 'en');

export function sortProjects(projects, key = 'updatedAt', direction = key === 'name' ? 'asc' : 'desc') {
  if (!SORT_KEYS.includes(key)) throw new RangeError('Invalid Project sort key');
  if (!SORT_DIRECTIONS.includes(direction)) throw new RangeError('Invalid Project sort direction');
  const factor = direction === 'asc' ? 1 : -1;
  return [...projects].sort((a, b) => {
    let order;
    if (key === 'name') order = collator.compare(a.name, b.name);
    else order = Date.parse(a[key]) - Date.parse(b[key]);
    return order === 0 ? idOrder(a, b) : order * factor;
  });
}

export function projectProgress(project) {
  const status = project.statusCounts ?? { toRead: 0, reading: 0, read: 0 };
  const total = Number.isSafeInteger(project.paperCount)
    ? project.paperCount
    : status.toRead + status.reading + status.read;
  const read = status.read ?? 0;
  return { total, read, value: total === 0 ? 0 : read / total };
}

export function projectResult(projects, options = {}) {
  const total = projects.length;
  const shown = sortProjects(filterProjects(projects, options), options.sortKey, options.direction);
  return { projects: shown, shown: shown.length, total };
}

export function confirmedResource(status, body) {
  if (status < 200 || status >= 300 || body?.outcome !== 'CONFIRMED' || !body.resource) return null;
  return structuredClone(body.resource);
}
