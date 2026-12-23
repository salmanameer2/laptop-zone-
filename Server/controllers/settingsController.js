const settingsService = require("../services/settingsService");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const { validateSettingsUpdate } = require("../validators/settingsValidators");

async function getPublicSettings(_request, response) {
  const settings = await settingsService.getPublicSettings();
  return sendSuccess(response, {
    message: "Public business settings retrieved successfully",
    data: settings,
  });
}

async function getAdminSettings(_request, response) {
  const settings = await settingsService.getAdminSettings();
  return sendSuccess(response, {
    message: "Business settings retrieved successfully",
    data: settings,
  });
}

async function updateSettings(request, response) {
  const { errors, value } = validateSettingsUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const settings = await settingsService.updateSettings(value);
  return sendSuccess(response, {
    message: "Business settings updated successfully.",
    data: settings,
  });
}

module.exports = {
  getAdminSettings,
  getPublicSettings,
  updateSettings,
};
