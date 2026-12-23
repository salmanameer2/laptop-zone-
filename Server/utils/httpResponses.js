function sendSuccess(
  response,
  { statusCode = 200, message, data, pagination } = {},
) {
  const payload = { success: true, message };

  if (data !== undefined) payload.data = data;
  if (pagination !== undefined) payload.pagination = pagination;

  return response.status(statusCode).json(payload);
}

function sendValidationError(response, errors, message = "Validation failed.") {
  return response.status(400).json({
    success: false,
    message,
    errors,
  });
}

function buildPagination({ page, limit, total }) {
  const safeTotal = Number.isFinite(total) ? Math.max(0, total) : 0;
  return {
    page,
    limit,
    total: safeTotal,
    totalPages: safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit),
  };
}

module.exports = {
  buildPagination,
  sendSuccess,
  sendValidationError,
};
