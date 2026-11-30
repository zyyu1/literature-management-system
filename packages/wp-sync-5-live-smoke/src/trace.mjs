const METHODS = new Set(['PROPFIND', 'GET', 'PUT', 'MKCOL']);
export const STEPS = Object.freeze(['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']);
const DEVICES = new Set(['A', 'B']);

export function createTrace(vaultRoot) {
  const rows = [];
  return Object.freeze({
    add({ seq, device, method, path, status, ms, step }) {
      if (!Number.isSafeInteger(seq) || seq < 1 || !DEVICES.has(device) ||
          !METHODS.has(method) || !STEPS.includes(step) ||
          !(status === null || (Number.isInteger(status) && status >= 100 && status <= 599)) ||
          !Number.isFinite(ms) || ms < 0) throw new TypeError('Invalid smoke trace record');

      let pathTemplate;
      if (path === '/LMS' && method === 'MKCOL') pathTemplate = '/LMS';
      else if (path === vaultRoot) pathTemplate = '/LMS/<vault>';
      else if (path === vaultRoot + '/vault.json') pathTemplate = '/LMS/<vault>/vault.json';
      else if (path === vaultRoot + '/devices') pathTemplate = '/LMS/<vault>/devices';
      else if (path.startsWith(vaultRoot + '/devices/')) {
        const suffix = path.slice((vaultRoot + '/devices/').length).split('/');
        if (suffix.length === 1) pathTemplate = '/LMS/<vault>/devices/<device>';
        else if (suffix[1] === 'HEAD.json' || suffix[1] === 'device.json') {
          pathTemplate = '/LMS/<vault>/devices/<device>/' + suffix[1];
        } else if (suffix[1] === 'ops') {
          pathTemplate = '/LMS/<vault>/devices/<device>/ops' + (suffix.length > 2 ? '/<segment>' : '');
        }
      }
      if (!pathTemplate) pathTemplate = '/LMS/<vault>/<resource>';
      rows.push(Object.freeze({ seq, device, method, pathTemplate, status, ms: Math.round(ms), step }));
    },
    records() {
      return rows.slice().sort((left, right) => left.seq - right.seq)
        .map((record, index) => ({ ...record, seq: index + 1 }));
    },
  });
}

export function summarizeSteps(steps) {
  for (const row of steps) {
    if (row.status === 'FAIL') {
      if (row.kind === 'OPERATIONAL') return 'INCONCLUSIVE';
      if (row.kind === 'SEMANTIC') return 'NO-GO';
      return 'PARTIAL';
    }
  }
  return steps.length === STEPS.length && steps.every((row, index) => row.step === STEPS[index] && row.status === 'PASS')
    ? 'GO'
    : 'PARTIAL';
}
