import { Denial, fingerprint } from '../../wp-01-synthetic-auth-api/src/policy.mjs';

export function createOperationLedger() {
  const principals = new Map();
  return Object.freeze({
    run(principal, operationId, input, perform) {
      let operations = principals.get(principal);
      if (!operations) {
        operations = new Map();
        principals.set(principal, operations);
      }
      const signature = fingerprint(input);
      const prior = operations.get(operationId);
      if (prior) {
        if (prior.signature !== signature) throw new Denial(409, 'OPERATION_ID_REUSE');
        return { ...prior.result, body: { ...prior.result.body, replayed: true }, replay: true };
      }
      const result = perform();
      operations.set(operationId, { signature, result });
      return result;
    },
  });
}
