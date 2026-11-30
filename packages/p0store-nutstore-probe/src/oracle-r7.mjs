// P0-STORE R7 per-device oracle (A115 §4, R7_PER_DEVICE_PROBE §2-§3).
//
// Pure classification over the observations the R7 runner collected; no I/O, no clock, no hidden
// state. Every step gets one of PASS / FAIL / UNRESOLVABLE and every NO-GO / PARTIAL /
// INCONCLUSIVE reason names the step it came from. The old L0-L12 oracle stays untouched.
export const R7_STEPS = Object.freeze(['N0', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7']);

const STEP_INDEX = new Map(R7_STEPS.map((stepId, index) => [stepId, index]));

export const NO_GO_REASONS = Object.freeze({
  SEGMENT_MISSING_N2: 'NO_GO_SEGMENT_MISSING@N2',
  SEGMENT_CHANGED_N2: 'NO_GO_SEGMENT_CHANGED@N2',
  SEGMENT_MISSING_N3: 'NO_GO_SEGMENT_MISSING@N3',
  SEGMENT_CHANGED_N6: 'NO_GO_SEGMENT_CHANGED@N6',
  SEGMENT_MISSING_N6: 'NO_GO_SEGMENT_MISSING@N6',
  TORN_READ: 'NO_GO_TORN_READ@N5',
  STALE_HEAD_ACCEPTED: 'NO_GO_STALE_HEAD_ACCEPTED@N4',
});

export const PARTIAL_REASONS = Object.freeze({
  LISTING_DELAY: 'PARTIAL_LISTING_DELAY@N3',
  HEAD_DELAY: 'PARTIAL_HEAD_DELAY@N4',
  CLEANUP_UNVERIFIED: 'PARTIAL_CLEANUP_UNVERIFIED@N7',
});

export const INCONCLUSIVE_REASONS = Object.freeze({
  STOP_BEFORE_N5: 'INCONCLUSIVE_STOP_BEFORE_N5',
  VALIDATOR_UNUSABLE: 'INCONCLUSIVE_VALIDATOR_UNUSABLE',
});

function stepStatus(stepId, status, reason = null) {
  return { step: stepId, status, reason };
}

function has(obs, key) {
  return obs !== null && typeof obs === 'object' && obs[key] !== undefined && obs[key] !== null;
}

// Pass/fail classification. A STOP is never re-classified as evidence: the step where it happened is
// UNRESOLVABLE, later steps were not run, and earlier evidence is preserved exactly as observed.
export function evaluateR7(obs = {}) {
  const steps = {};
  const noGo = [];
  const partial = [];
  let inconclusive = null;
  const stop = has(obs, 'stop') ? obs.stop : null;
  const stopIndex = stop !== null && STEP_INDEX.has(stop.step) ? STEP_INDEX.get(stop.step) : -1;
  const stopReason = stop !== null && typeof stop.rule === 'string' ? `STOP_${stop.rule}` : 'STOP';

  function noteInconclusive(reason) {
    if (inconclusive === null) inconclusive = reason;
  }

  for (const stepId of R7_STEPS) {
    const index = STEP_INDEX.get(stepId);
    if (stopIndex >= 0 && index > stopIndex) {
      steps[stepId] = stepStatus(stepId, 'UNRESOLVABLE', 'NOT_RUN');
      continue;
    }
    if (stopIndex >= 0 && index === stopIndex) {
      steps[stepId] = stepStatus(stepId, 'UNRESOLVABLE', stopReason);
      continue;
    }
    switch (stepId) {
      case 'N0': {
        if (has(obs, 'n0') && obs.n0.pass === true) {
          steps.N0 = stepStatus('N0', 'PASS');
        } else {
          steps.N0 = stepStatus('N0', 'UNRESOLVABLE', 'N0_SETUP_FAILED');
          noteInconclusive(INCONCLUSIVE_REASONS.STOP_BEFORE_N5);
        }
        break;
      }
      case 'N1': {
        if (has(obs, 'n1') && obs.n1.pass === true) {
          steps.N1 = stepStatus('N1', 'PASS');
        } else {
          steps.N1 = stepStatus('N1', 'UNRESOLVABLE', 'N1_SEGMENT_CREATE_FAILED');
          noteInconclusive(INCONCLUSIVE_REASONS.VALIDATOR_UNUSABLE);
        }
        break;
      }
      case 'N2': {
        const acknowledged = has(obs, 'n1') && obs.n1.pass === true;
        if (has(obs, 'n2') && obs.n2.changed === true) {
          if (acknowledged) {
            steps.N2 = stepStatus('N2', 'FAIL', 'N2_SEGMENT_CHANGED');
            noGo.push(NO_GO_REASONS.SEGMENT_CHANGED_N2);
          } else {
            steps.N2 = stepStatus('N2', 'UNRESOLVABLE', 'N2_SEGMENT_CHANGED_UNACKNOWLEDGED');
          }
        } else if (has(obs, 'n2') && obs.n2.missing === true) {
          // A single immediate miss is not yet the 10 s bound: N3 and N6 decide, because a transient
          // read gap that clears by then is visibility, not loss.
          steps.N2 = stepStatus('N2', 'UNRESOLVABLE', 'N2_SEGMENT_MISSING');
        } else if (has(obs, 'n2') && obs.n2.pass === true) {
          steps.N2 = stepStatus('N2', 'PASS');
        } else {
          steps.N2 = stepStatus('N2', 'UNRESOLVABLE', 'N2_SEGMENT_READ_UNDECIDABLE');
        }
        break;
      }
      case 'N3': {
        if (has(obs, 'n3') && obs.n3.complete === true) {
          steps.N3 = stepStatus('N3', 'PASS');
          if (obs.n3.completeAt > 0) partial.push(PARTIAL_REASONS.LISTING_DELAY);
        } else if (has(obs, 'n1') && obs.n1.pass === true) {
          // Only an acknowledged segment can be "missing after 10 s".
          steps.N3 = stepStatus('N3', 'FAIL', 'N3_LISTING_INCOMPLETE');
          noGo.push(NO_GO_REASONS.SEGMENT_MISSING_N3);
        } else {
          steps.N3 = stepStatus('N3', 'UNRESOLVABLE', 'N3_LISTING_INCOMPLETE_UNACKNOWLEDGED');
        }
        break;
      }
      case 'N4': {
        if (has(obs, 'n4') && obs.n4.staleAccepted === true) {
          steps.N4 = stepStatus('N4', 'FAIL', 'N4_STALE_HEAD_ACCEPTED');
          noGo.push(NO_GO_REASONS.STALE_HEAD_ACCEPTED);
        } else if (has(obs, 'n4') && obs.n4.pass === true) {
          steps.N4 = stepStatus('N4', 'PASS');
          if (obs.n4.headDelay > 0) partial.push(PARTIAL_REASONS.HEAD_DELAY);
        } else {
          steps.N4 = stepStatus('N4', 'UNRESOLVABLE', 'N4_HEAD_CAS_UNUSABLE');
          noteInconclusive(INCONCLUSIVE_REASONS.VALIDATOR_UNUSABLE);
        }
        break;
      }
      case 'N5': {
        if (has(obs, 'n5') && obs.n5.torn === true) {
          steps.N5 = stepStatus('N5', 'FAIL', 'N5_TORN_READ');
          noGo.push(NO_GO_REASONS.TORN_READ);
        } else if (has(obs, 'n5') && obs.n5.pass === true) {
          steps.N5 = stepStatus('N5', 'PASS');
        } else {
          steps.N5 = stepStatus('N5', 'UNRESOLVABLE', 'N5_TORN_READ_UNDECIDABLE');
          noteInconclusive(INCONCLUSIVE_REASONS.VALIDATOR_UNUSABLE);
        }
        break;
      }
      case 'N6': {
        const acknowledged = has(obs, 'n1') && obs.n1.pass === true;
        if (has(obs, 'n6') && obs.n6.changed === true) {
          if (acknowledged) {
            steps.N6 = stepStatus('N6', 'FAIL', 'N6_SEGMENT_CHANGED');
            noGo.push(NO_GO_REASONS.SEGMENT_CHANGED_N6);
          } else {
            steps.N6 = stepStatus('N6', 'UNRESOLVABLE', 'N6_SEGMENT_CHANGED_UNACKNOWLEDGED');
          }
        } else if (has(obs, 'n6') && obs.n6.missing === true) {
          if (acknowledged) {
            steps.N6 = stepStatus('N6', 'FAIL', 'N6_SEGMENT_MISSING');
            noGo.push(NO_GO_REASONS.SEGMENT_MISSING_N6);
          } else {
            steps.N6 = stepStatus('N6', 'UNRESOLVABLE', 'N6_SEGMENT_MISSING_UNACKNOWLEDGED');
          }
        } else if (has(obs, 'n6') && obs.n6.pass === true) {
          steps.N6 = stepStatus('N6', 'PASS');
        } else {
          steps.N6 = stepStatus('N6', 'UNRESOLVABLE', 'N6_IMMUTABILITY_UNDECIDABLE');
        }
        break;
      }
      case 'N7': {
        if (has(obs, 'n7') && obs.n7.cleanupVerified === true) {
          steps.N7 = stepStatus('N7', 'PASS');
        } else {
          steps.N7 = stepStatus('N7', 'UNRESOLVABLE', 'N7_CLEANUP_UNVERIFIED');
          partial.push(PARTIAL_REASONS.CLEANUP_UNVERIFIED);
        }
        break;
      }
      default:
        steps[stepId] = stepStatus(stepId, 'UNRESOLVABLE', 'UNKNOWN_STEP');
    }
  }

  return {
    steps,
    noGo,
    partial,
    inconclusive: noGo.length > 0 ? null : inconclusive,
  };
}
