const BusinessSettings = require("../models/BusinessSettings");
const { BUSINESS_SETTINGS_KEY } = require("../utils/catalogConstants");
const {
  DEFAULT_SETTINGS,
  cloneSettings,
} = require("../utils/siteDefaults");
const {
  toAdminSettings,
  toPublicSettings,
} = require("../utils/serializers");

/**
 * Public business settings with fallbacks. Only public fields are ever
 * returned; admin account data is not part of this model.
 */
async function getPublicSettings() {
  const settings = await BusinessSettings.findOne({
    key: BUSINESS_SETTINGS_KEY,
  }).lean();
  return toPublicSettings(cloneSettings(settings || DEFAULT_SETTINGS));
}

async function getAdminSettings() {
  const settings = await BusinessSettings.findOne({
    key: BUSINESS_SETTINGS_KEY,
  }).lean();
  return toAdminSettings(cloneSettings(settings || DEFAULT_SETTINGS));
}

async function updateSettings(payload) {
  const updated = await BusinessSettings.findOneAndUpdate(
    { key: BUSINESS_SETTINGS_KEY },
    {
      $set: payload,
      $setOnInsert: { key: BUSINESS_SETTINGS_KEY },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();

  return toAdminSettings(updated);
}

module.exports = {
  getAdminSettings,
  getPublicSettings,
  updateSettings,
};
