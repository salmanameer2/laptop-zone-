const {
  cleanupUploadedImage,
  createImageUploadSignature,
} = require("../services/cloudinaryService");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const {
  validateImageCleanupRequest,
  validateUploadSignatureRequest,
} = require("../validators/uploadValidators");

async function createUploadSignature(request, response) {
  const { errors, value } = validateUploadSignatureRequest(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const data = createImageUploadSignature(value);

  return sendSuccess(response, {
    message: "Upload signature generated successfully.",
    data,
  });
}

async function cleanupUploaded(request, response) {
  const { errors, value } = validateImageCleanupRequest(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const data = await cleanupUploadedImage(value.publicId);

  return sendSuccess(response, {
    message: "Uploaded image cleaned up successfully.",
    data,
  });
}

module.exports = {
  cleanupUploaded,
  createUploadSignature,
};
