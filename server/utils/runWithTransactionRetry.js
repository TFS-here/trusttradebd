const mongoose = require('mongoose');

const isTransientTransactionError = (err) => {
  if (!err) return false;
  if (typeof err.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError')) {
    return true;
  }
  if (Array.isArray(err.errorLabels) && err.errorLabels.includes('TransientTransactionError')) {
    return true;
  }
  if (err.code === 24 || err.code === 112) {
    return true;
  }
  return /TransientTransactionError|WriteConflict|Unable to acquire .* lock/i.test(
    String(err.message || '')
  );
};

/**
 * Executes a Mongoose transaction callback with bounded retry when MongoDB
 * aborts due to transient lock contention (e.g. 5ms IX lock timeouts on
 * cold-start index creation or concurrent writes) or WriteConflict.
 */
async function runWithTransactionRetry(work, { maxAttempts = 4, baseDelayMs = 75 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const result = await work(session);
      if (session.inTransaction()) {
        await session.commitTransaction();
      }
      return result;
    } catch (err) {
      if (session.inTransaction()) {
        await session.abortTransaction().catch(() => {});
      }
      lastErr = err;
      if (!isTransientTransactionError(err) || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    } finally {
      session.endSession();
    }
  }
  throw lastErr;
}

module.exports = { runWithTransactionRetry, isTransientTransactionError };
