const inquiryService = require("../services/inquiryService");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const { isValidObjectIdString } = require("../validators/commonValidators");
const {
  parseInquiryListQuery,
  validateInquiryCreate,
  validateInquiryNotesUpdate,
  validateInquiryReadUpdate,
  validateInquiryStatusUpdate,
} = require("../validators/inquiryValidators");
const AppError = require("../utils/AppError");

function assertInquiryId(id) {
  if (!isValidObjectIdString(id)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function submitInquiry(request, response) {
  const { errors, value } = validateInquiryCreate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const receipt = await inquiryService.createInquiry(value);

  return sendSuccess(response, {
    statusCode: 201,
    message: "Inquiry submitted successfully.",
    data: receipt,
  });
}

async function listInquiries(request, response) {
  const { errors, value } = parseInquiryListQuery(request.query);
  if (errors.length > 0) return sendValidationError(response, errors);

  const { inquiries, pagination } = await inquiryService.listInquiries(value);

  return sendSuccess(response, {
    message: "Inquiries retrieved successfully",
    data: inquiries,
    pagination,
  });
}

async function getInquiry(request, response) {
  assertInquiryId(request.params.id);

  const inquiry = await inquiryService.getInquiryById(request.params.id);

  return sendSuccess(response, {
    message: "Inquiry retrieved successfully",
    data: inquiry,
  });
}

async function updateInquiryStatus(request, response) {
  assertInquiryId(request.params.id);

  const { errors, value } = validateInquiryStatusUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const inquiry = await inquiryService.updateInquiryStatus(
    request.params.id,
    value.status,
  );

  return sendSuccess(response, {
    message: "Inquiry status updated successfully.",
    data: inquiry,
  });
}

async function updateInquiryRead(request, response) {
  assertInquiryId(request.params.id);

  const { errors, value } = validateInquiryReadUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const inquiry = await inquiryService.updateInquiryReadStatus(
    request.params.id,
    value.isRead,
  );

  return sendSuccess(response, {
    message: "Inquiry read status updated successfully.",
    data: inquiry,
  });
}

async function updateInquiryNotes(request, response) {
  assertInquiryId(request.params.id);

  const { errors, value } = validateInquiryNotesUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const inquiry = await inquiryService.updateInquiryNotes(
    request.params.id,
    value.internalNotes,
  );

  return sendSuccess(response, {
    message: "Inquiry notes updated successfully.",
    data: inquiry,
  });
}

async function deleteInquiry(request, response) {
  assertInquiryId(request.params.id);

  const data = await inquiryService.deleteInquiry(request.params.id);

  return sendSuccess(response, {
    message: "Inquiry deleted successfully.",
    data,
  });
}

module.exports = {
  deleteInquiry,
  getInquiry,
  listInquiries,
  submitInquiry,
  updateInquiryNotes,
  updateInquiryRead,
  updateInquiryStatus,
};
