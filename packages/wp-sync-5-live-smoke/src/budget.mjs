export const SMOKE_LIMITS = Object.freeze({
  requests: 400,
  elapsedMs: 10 * 60 * 1000,
  uploadBytes: 256 * 1024,
});

export class BudgetError extends Error {
  constructor(code) {
    super(code);
    this.name = 'BudgetError';
    this.code = code;
  }
}

export function createBudget({ limits = {}, clock = () => performance.now() } = {}) {
  const caps = { ...SMOKE_LIMITS, ...limits };
  for (const [limit, maximum] of Object.entries(SMOKE_LIMITS)) {
    if (!Number.isSafeInteger(caps[limit]) || caps[limit] < 1 || caps[limit] > maximum) {
      throw new RangeError('Invalid smoke budget');
    }
  }
  const start = clock();
  let requests = 0;
  let sequence = 0;
  let uploadBytes = 0;
  let blocked = null;

  function stop(code) {
    blocked = code;
    throw new BudgetError(code);
  }
  function remainingMs() {
    if (blocked) throw new BudgetError(blocked);
    const remaining = Math.floor(caps.elapsedMs - (clock() - start));
    if (remaining <= 0) stop('BUDGET_TIME');
    return remaining;
  }
  function authorize(bytes, stepRemaining = Infinity) {
    const time = Math.min(remainingMs(), Math.floor(stepRemaining));
    if (time <= 0) throw new BudgetError('VISIBILITY_TIMEOUT');
    if (requests >= caps.requests) stop('BUDGET_REQUESTS');
    if (uploadBytes + bytes > caps.uploadBytes) stop('BUDGET_UPLOAD');
    requests += 1;
    uploadBytes += bytes;
    const seq = ++sequence;
    let released = false;
    return {
      seq,
      time,
      release() {
        if (released) return;
        released = true;
        requests -= 1;
        uploadBytes -= bytes;
      },
    };
  }
  return Object.freeze({
    authorize,
    remainingMs,
    checkCaps() {
      if (requests >= caps.requests) stop('BUDGET_REQUESTS');
      if (uploadBytes >= caps.uploadBytes) stop('BUDGET_UPLOAD');
    },
    snapshot() {
      return { requests, uploadBytes, elapsedMs: Math.max(0, Math.round(clock() - start)) };
    },
  });
}
