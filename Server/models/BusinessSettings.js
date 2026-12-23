const mongoose = require("mongoose");
const { BUSINESS_SETTINGS_KEY } = require("../utils/catalogConstants");
const {
  isAllowedImageUrl,
  isValidEmail,
  isValidPhoneNumber,
} = require("../validators/commonValidators");

const openingHourSchema = new mongoose.Schema(
  {
    days: {
      type: String,
      trim: true,
      maxlength: [60, "Opening days must be 60 characters or fewer."],
      default: "",
    },
    time: {
      type: String,
      trim: true,
      maxlength: [80, "Opening time must be 80 characters or fewer."],
      default: "",
    },
  },
  { _id: false },
);

/**
 * Singleton public business settings. Admin account details are intentionally
 * NOT part of this document and can never be stored or published here.
 */
const businessSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: BUSINESS_SETTINGS_KEY,
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: [120, "Business name must be 120 characters or fewer."],
      default: "Laptop Zone By JK",
    },
    ownerName: {
      type: String,
      trim: true,
      maxlength: [120, "Owner name must be 120 characters or fewer."],
      default: "",
    },
    rating: {
      type: Number,
      min: [0, "Rating must be between 0 and 5."],
      max: [5, "Rating must be between 0 and 5."],
      default: 0,
    },
    tagline: {
      type: String,
      trim: true,
      maxlength: [120, "Tagline must be 120 characters or fewer."],
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: [600, "Description must be 600 characters or fewer."],
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, "Phone number must be 20 characters or fewer."],
      default: "",
      validate: {
        validator(value) {
          return !value || isValidPhoneNumber(value);
        },
        message: "A valid contact phone number is required.",
      },
    },
    whatsapp: {
      type: String,
      trim: true,
      maxlength: [20, "WhatsApp number must be 20 characters or fewer."],
      default: "",
      validate: {
        validator(value) {
          return !value || /^\d{10,15}$/.test(value);
        },
        message: "WhatsApp number must contain 10 to 15 digits only.",
      },
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [254, "Email must be 254 characters or fewer."],
      default: "",
      validate: {
        validator(value) {
          return !value || isValidEmail(value);
        },
        message: "A valid email address is required.",
      },
    },
    address: {
      line1: {
        type: String,
        trim: true,
        maxlength: [160, "Address line 1 must be 160 characters or fewer."],
        default: "",
      },
      line2: {
        type: String,
        trim: true,
        maxlength: [160, "Address line 2 must be 160 characters or fewer."],
        default: "",
      },
      city: {
        type: String,
        trim: true,
        maxlength: [80, "City must be 80 characters or fewer."],
        default: "",
      },
      country: {
        type: String,
        trim: true,
        maxlength: [80, "Country must be 80 characters or fewer."],
        default: "",
      },
    },
    mapUrl: {
      type: String,
      trim: true,
      maxlength: [500, "Map URL must be 500 characters or fewer."],
      default: "",
      validate: {
        validator(value) {
          return !value || isAllowedImageUrl(value);
        },
        message: "Map URL must be an http(s) URL.",
      },
    },
    hours: {
      type: [openingHourSchema],
      default: [],
      validate: {
        validator(list) {
          return Array.isArray(list) && list.length <= 10;
        },
        message: "At most 10 opening hour rows are allowed.",
      },
    },
    socials: {
      facebook: { type: String, trim: true, maxlength: 500, default: "" },
      instagram: { type: String, trim: true, maxlength: 500, default: "" },
      youtube: { type: String, trim: true, maxlength: 500, default: "" },
      x: { type: String, trim: true, maxlength: 500, default: "" },
    },
    footerInfo: {
      about: {
        type: String,
        trim: true,
        maxlength: [400, "Footer about text must be 400 characters or fewer."],
        default: "",
      },
      note: {
        type: String,
        trim: true,
        maxlength: [300, "Footer note must be 300 characters or fewer."],
        default: "",
      },
    },
    siteUrl: {
      type: String,
      trim: true,
      maxlength: [300, "Site URL must be 300 characters or fewer."],
      default: "",
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_document, returnedObject) => {
        delete returnedObject.__v;
        return returnedObject;
      },
    },
    toObject: {
      transform: (_document, returnedObject) => {
        delete returnedObject.__v;
        return returnedObject;
      },
    },
  },
);

const BusinessSettings =
  mongoose.models.BusinessSettings ||
  mongoose.model("BusinessSettings", businessSettingsSchema);

module.exports = BusinessSettings;
