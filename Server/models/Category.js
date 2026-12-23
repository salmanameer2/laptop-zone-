const mongoose = require("mongoose");
const {
  CATEGORY_STATUSES,
  CATEGORY_TYPES,
} = require("../utils/catalogConstants");
const {
  generateSlug,
  isAllowedImageUrl,
  isValidSlug,
} = require("../validators/commonValidators");

const categoryImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      trim: true,
      maxlength: [2048, "Image URL must be 2048 characters or fewer."],
      default: "",
      validate: {
        validator(value) {
          return !value || isAllowedImageUrl(value);
        },
        message:
          "Image URL must be an http(s) URL or a local path starting with /.",
      },
    },
    publicId: {
      type: String,
      trim: true,
      maxlength: [200, "Image public ID must be 200 characters or fewer."],
      default: "",
    },
    alt: {
      type: String,
      trim: true,
      maxlength: [200, "Image alt text must be 200 characters or fewer."],
      default: "",
    },
  },
  { _id: false },
);

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required."],
      trim: true,
      minlength: [2, "Category name must be at least 2 characters."],
      maxlength: [80, "Category name must be 80 characters or fewer."],
    },
    slug: {
      type: String,
      required: [true, "Slug is required."],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [200, "Slug must be 200 characters or fewer."],
      validate: {
        validator(value) {
          return isValidSlug(value, 200);
        },
        message:
          "Slug must contain only lowercase letters, numbers, and hyphens.",
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description must be 500 characters or fewer."],
      default: "",
    },
    type: {
      type: String,
      required: [true, "Category type is required."],
      enum: {
        values: CATEGORY_TYPES,
        message: `Category type must be one of: ${CATEGORY_TYPES.join(", ")}.`,
      },
    },
    image: {
      type: categoryImageSchema,
      default: () => ({ url: "", publicId: "", alt: "" }),
    },
    status: {
      type: String,
      enum: {
        values: CATEGORY_STATUSES,
        message: `Status must be one of: ${CATEGORY_STATUSES.join(", ")}.`,
      },
      default: "Active",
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

categorySchema.pre("validate", function normalizeCategory() {
  if (!this.slug && this.name) {
    this.slug = generateSlug(this.name);
  }
});

const Category =
  mongoose.models.Category || mongoose.model("Category", categorySchema);

module.exports = Category;
