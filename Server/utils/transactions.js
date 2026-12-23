/**
 * Runs multi-document writes inside a MongoDB transaction when the connected
 * deployment supports them (MongoDB Atlas, replica sets, or sharded clusters).
 *
 * Local standalone MongoDB servers do not support transactions. In that case
 * the work runs without a session, and callers apply their own best-effort
 * cleanup for the non-transactional path.
 *
 * When Mongoose is not connected (for example unit tests that stub model
 * methods), the work also runs directly without opening a session.
 */

const mongoose = require("mongoose");

const UNSUPPORTED_TRANSACTION_CODES = new Set([20, 303]);

function isTransactionUnsupportedError(error) {
  if (!error) return false;
  if (error.name === "AppError") return false;
  if (UNSUPPORTED_TRANSACTION_CODES.has(error.code)) return true;
  if (error.codeName === "IllegalOperation") return true;

  const message = String(error.message || "");
  return /transaction numbers are only allowed|transactions are not supported|does not support transactions|replica set member or mongos/i.test(
    message,
  );
}

async function runInTransaction(work) {
  if (mongooseConnectionReady() !== 1) {
    return work(null);
  }

  const session = await mongoose.startSession();
  let result;
  let needsFallback = false;

  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      needsFallback = true;
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  if (needsFallback) {
    return work(null);
  }

  return result;
}

function mongooseConnectionReady() {
  return mongoose.connection.readyState;
}

module.exports = { isTransactionUnsupportedError, runInTransaction };
