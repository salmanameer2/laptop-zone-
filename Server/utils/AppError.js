class AppError extends Error {
  constructor(message, statusCode = 500, options = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.expose = options.expose ?? statusCode < 500;
    this.details = options.details;
    this.errors = options.errors;
    this.headers = options.headers;
    Error.captureStackTrace?.(this, AppError);
  }
}

module.exports = AppError;
