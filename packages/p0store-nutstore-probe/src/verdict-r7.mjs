// P0-STORE R7 per-device verdict (R7_PER_DEVICE_PROBE §3).
//
// Fixed precedence, exactly as the spec orders it:
//   1. NO-GO          - loss/alteration/torn read/accepted stale HEAD write;
//   2. INCONCLUSIVE   - a STOP before N5 completed, or validators that cannot be used;
//   3. PARTIAL        - correct, but listing or HEAD visibility needed > 0 s (<= 10 s), or cleanup
//                       could not be verified;
//   4. GO             - everything correct with immediate visibility.
// The old A90/A92 verdict module stays untouched.
import { evaluateR7, R7_STEPS } from './oracle-r7.mjs';

const STEP_ORDER = R7_STEPS;

export function computeR7Verdict(obs = {}) {
  const evaluation = evaluateR7(obs);
  const stop = obs !== null && typeof obs === 'object' && obs.stop ? obs.stop : null;
  const stopReasons = stop !== null && typeof stop.rule === 'string' && typeof stop.step === 'string'
    ? [`STOP_${stop.rule}@${stop.step}`]
    : [];
  const completedN5 = obs.completedN5 === true;

  if (evaluation.noGo.length > 0) {
    return {
      verdict: 'NO-GO',
      rule: 'NO_GO_EVIDENCE',
      reasons: [...new Set([...evaluation.noGo, ...stopReasons])],
      unresolved: false,
      steps: evaluation.steps,
    };
  }

  if ((stop !== null && !completedN5) || evaluation.inconclusive !== null) {
    return {
      verdict: 'INCONCLUSIVE',
      rule: 'INCONCLUSIVE_BEFORE_N5_COMPLETE',
      reasons: [...new Set([
        ...(evaluation.inconclusive === null ? [] : [evaluation.inconclusive]),
        ...stopReasons,
      ])],
      unresolved: true,
      steps: evaluation.steps,
    };
  }

  if (stop !== null || evaluation.partial.length > 0) {
    return {
      verdict: 'PARTIAL',
      rule: 'PARTIAL_LIMITING_CONDITION',
      reasons: [...new Set([...evaluation.partial, ...stopReasons])],
      unresolved: false,
      steps: evaluation.steps,
    };
  }

  return {
    verdict: 'GO',
    rule: 'GO_ALL_CRITERIA_PASSED',
    reasons: [],
    unresolved: false,
    steps: evaluation.steps,
  };
}

export { STEP_ORDER };
