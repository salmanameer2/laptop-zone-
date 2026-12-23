const AppError = require("../utils/AppError");
const { formatDbError } = require("../config/db");

function notFoundHandler(request, _response, next) {
  next(
    new AppError(
      `Route not found: ${request.method} ${request.originalUrl}`,
      404,
    ),
  );
}

function buildErrorResponse(error) {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return {
      statusCode: 400,
      message: "Malformed JSON request body.",
    };
  }

  if (error && error.name === "ValidationError") {
    return {
      statusCode: 400,
      message: "Validation failed.",
      details: Object.keys(error.errors || {}),
    };
  }

  if (error && error.name === "CastError") {
    return {
      statusCode: 400,
      message: "Invalid identifier.",
    };
  }

  if (error && error.code === 11000) {
    return {
      statusCode: 409,
      message: "A record with those details already exists.",
    };
  }

  if (error && error.name === "JsonWebTokenError") {
    return {
      statusCode: 401,
      message: "Invalid authentication token.",
    };
  }

  if (error && error.name === "TokenExpiredError") {
    return {
      statusCode: 401,
      message: "Session has expired. Please log in again.",
    };
  }

  const statusCode =
    Number.isInteger(error?.statusCode) && error.statusCode >= 400
      ? error.statusCode
      : Number.isInteger(error?.status) && error.status >= 400
        ? error.status
        : 500;

  const isKnownError = Boolean(error?.expose) || statusCode < 500;

  return {
    statusCode,
    message: isKnownError
      ? error.message || "Request could not be processed."
      : "Internal server error.",
    errors:
      isKnownError && Array.isArray(error?.errors) ? error.errors : undefined,
  };
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  const { statusCode, message, details, errors } = buildErrorResponse(error);

  if (statusCode >= 500) {
    console.error(
      "[error] Unhandled server error:",
      formatDbError(error?.stack || message),
    );
  }

  if (error?.headers && typeof error.headers === "object") {
    for (const [name, value] of Object.entries(error.headers)) {
      response.set(name, value);
    }
  }

  const payload = {
    success: false,
    message,
  };

  if (details) payload.details = details;
  if (errors) payload.errors = errors;

  return response.status(statusCode).json(payload);
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
