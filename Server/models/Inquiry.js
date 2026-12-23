const mongoose = require("mongoose");
const {
  INQUIRY_STATUSES,
  INQUIRY_TYPES,
} = require("../utils/catalogConstants");
const {
  MAX_ESTIMATED_QUANTITY,
  MAX_INTERNAL_NOTES_LENGTH,
} = require("../utils/catalogConstants");
const {
  isValidEmail,
  isValidPhoneNumber,
} = require("../validators/commonValidators");

const inquirySchema = new mongoose.Schema(
  {
    customerName: {
      type: String,
      required: [true, "Customer name is required."],
      trim: true,
      minlength: [2, "Customer name must be at least 2 characters."],
      maxlength: [100, "Customer name must be 100 characters or fewer."],
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      lowercase: true,
      trim: true,
      maxlength: [254, "Email must be 254 characters or fewer."],
      validate: {
        validator: isValidEmail,
        message: "A valid email address is required.",
      },
    },
    phone: {
      type: String,
      required: [true, "Phone number is required."],
      trim: true,
      maxlength: [20, "Phone number must be 20 characters or fewer."],
      validate: {
        validator: isValidPhoneNumber,
        message: "A valid phone number is required.",
      },
    },
    inquiryType: {
      type: String,
      required: [true, "Inquiry type is required."],
      enum: {
        values: INQUIRY_TYPES,
        message: `Inquiry type must be one of: ${INQUIRY_TYPES.join(", ")}.`,
      },
      default: "General",
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    subject: {
      type: String,
      required: [true, "Subject is required."],
      trim: true,
      minlength: [2, "Subject must be at least 2 characters."],
      maxlength: [150, "Subject must be 150 characters or fewer."],
    },
    message: {
      type: String,
      required: [true, "Message is required."],
      trim: true,
      minlength: [10, "Message must be at least 10 characters."],
      maxlength: [2000, "Message must be 2000 characters or fewer."],
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: INQUIRY_STATUSES,
        message: `Status must be one of: ${INQUIRY_STATUSES.join(", ")}.`,
      },
      default: "New",
      index: true,
    },
    contactPerson: {
      type: String,
      trim: true,
      maxlength: [100, "Contact person must be 100 characters or fewer."],
      default: "",
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: [150, "Business name must be 150 characters or fewer."],
      default: "",
    },
    whatsapp: {
      type: String,
      trim: true,
      maxlength: [20, "WhatsApp number must be 20 characters or fewer."],
      default: "",
    },
    productOfInterest: {
      type: String,
      trim: true,
      maxlength: [160, "Product of interest must be 160 characters or fewer."],
      default: "",
    },
    estimatedQuantity: {
      type: Number,
      min: [1, "Estimated quantity must be at least 1."],
      max: [
        MAX_ESTIMATED_QUANTITY,
        `Estimated quantity must not exceed ${MAX_ESTIMATED_QUANTITY}.`,
      ],
      validate: {
        validator(value) {
          return value === null || value === undefined || Number.isInteger(value);
        },
        message: "Estimated quantity must be a whole number.",
      },
      default: null,
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: [
        MAX_INTERNAL_NOTES_LENGTH,
        `Internal notes must be ${MAX_INTERNAL_NOTES_LENGTH} characters or fewer.`,
      ],
      default: "",
      select: false,
    },
    isRead: {
      type: Boolean,
      default: false,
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

inquirySchema.index({ createdAt: -1 });
inquirySchema.index({ inquiryType: 1, createdAt: -1 });
inquirySchema.index({ status: 1, createdAt: -1 });

const Inquiry =
  mongoose.models.Inquiry || mongoose.model("Inquiry", inquirySchema);

module.exports = Inquiry;
