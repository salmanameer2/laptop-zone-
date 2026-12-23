const mongoose = require("mongoose");
const {
  MAX_ADDITIONAL_SPECIFICATIONS,
  MAX_HIGHLIGHT_LENGTH,
  MAX_PRICE,
  MAX_PRODUCT_BADGES,
  MAX_PRODUCT_HIGHLIGHTS,
  MAX_PRODUCT_IMAGES,
  PRODUCT_BADGES,
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
} = require("../utils/catalogConstants");
const {
  generateSlug,
  isAllowedImageUrl,
  isValidSlug,
} = require("../validators/commonValidators");

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]*$/;
const SPEC_TEXT_MAX_LENGTH = 160;

const additionalSpecificationSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, "Additional specification label is required."],
      trim: true,
      maxlength: [80, "Specification label must be 80 characters or fewer."],
    },
    value: {
      type: String,
      required: [true, "Additional specification value is required."],
      trim: true,
      maxlength: [200, "Specification value must be 200 characters or fewer."],
    },
  },
  { _id: false },
);

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, "Image URL is required."],
      trim: true,
      maxlength: [2048, "Image URL must be 2048 characters or fewer."],
      validate: {
        validator: isAllowedImageUrl,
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
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

const productSpecificationsSchema = new mongoose.Schema(
  {
    processor: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "Processor must be 160 characters or fewer."],
      default: "",
    },
    ram: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "RAM must be 160 characters or fewer."],
      default: "",
    },
    storage: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "Storage must be 160 characters or fewer."],
      default: "",
    },
    graphics: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "Graphics must be 160 characters or fewer."],
      default: "",
    },
    display: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "Display must be 160 characters or fewer."],
      default: "",
    },
    operatingSystem: {
      type: String,
      trim: true,
      maxlength: [
        SPEC_TEXT_MAX_LENGTH,
        "Operating system must be 160 characters or fewer.",
      ],
      default: "",
    },
    connectivity: {
      type: String,
      trim: true,
      maxlength: [
        SPEC_TEXT_MAX_LENGTH,
        "Connectivity must be 160 characters or fewer.",
      ],
      default: "",
    },
    battery: {
      type: String,
      trim: true,
      maxlength: [SPEC_TEXT_MAX_LENGTH, "Battery must be 160 characters or fewer."],
      default: "",
    },
    additional: {
      type: [additionalSpecificationSchema],
      default: [],
      validate: {
        validator(list) {
          return (
            Array.isArray(list) && list.length <= MAX_ADDITIONAL_SPECIFICATIONS
          );
        },
        message: `At most ${MAX_ADDITIONAL_SPECIFICATIONS} additional specifications are allowed.`,
      },
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required."],
      trim: true,
      minlength: [2, "Product name must be at least 2 characters."],
      maxlength: [160, "Product name must be 160 characters or fewer."],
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
    sku: {
      type: String,
      required: [true, "SKU is required."],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [40, "SKU must be 40 characters or fewer."],
      validate: {
        validator(value) {
          return SKU_PATTERN.test(value);
        },
        message:
          "SKU may contain only letters, numbers, dots, underscores, and hyphens.",
      },
    },
    brand: {
      type: String,
      required: [true, "Brand is required."],
      trim: true,
      maxlength: [80, "Brand must be 80 characters or fewer."],
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required."],
      index: true,
    },
    type: {
      type: String,
      required: [true, "Product type is required."],
      enum: {
        values: PRODUCT_TYPES,
        message: `Product type must be one of: ${PRODUCT_TYPES.join(", ")}.`,
      },
      index: true,
    },
    condition: {
      type: String,
      enum: {
        values: PRODUCT_CONDITIONS,
        message: `Condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}.`,
      },
      default: "New",
    },
    shortDescription: {
      type: String,
      trim: true,
      maxlength: [300, "Short description must be 300 characters or fewer."],
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: [5000, "Description must be 5000 characters or fewer."],
      default: "",
    },
    specifications: {
      type: productSpecificationsSchema,
      default: () => ({}),
    },
    retailPrice: {
      type: Number,
      required: [true, "Retail price is required."],
      min: [0.01, "Retail price must be greater than 0."],
      max: [MAX_PRICE, `Retail price must not exceed ${MAX_PRICE}.`],
      validate: {
        validator: Number.isFinite,
        message: "Retail price must be a valid number.",
      },
    },
    wholesalePrice: {
      type: Number,
      required: [true, "Wholesale price is required."],
      min: [0.01, "Wholesale price must be greater than 0."],
      max: [MAX_PRICE, `Wholesale price must not exceed ${MAX_PRICE}.`],
      validate: [
        {
          validator: Number.isFinite,
          message: "Wholesale price must be a valid number.",
        },
        {
          validator(value) {
            if (typeof this.retailPrice !== "number" || !Number.isFinite(value)) {
              return true;
            }
            return value <= this.retailPrice;
          },
          message: "Wholesale price must not exceed retail price.",
        },
      ],
    },
    images: {
      type: [productImageSchema],
      default: [],
      validate: {
        validator(images) {
          return Array.isArray(images) && images.length <= MAX_PRODUCT_IMAGES;
        },
        message: `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
      },
    },
    salePrice: {
      type: Number,
      default: null,
      min: [0.01, "Sale price must be greater than 0."],
      max: [MAX_PRICE, `Sale price must not exceed ${MAX_PRICE}.`],
    },
    saleStartDate: {
      type: Date,
      default: null,
    },
    saleEndDate: {
      type: Date,
      default: null,
    },
    badges: {
      type: [
        {
          type: String,
          enum: {
            values: PRODUCT_BADGES,
            message: `Badges must be one of: ${PRODUCT_BADGES.join(", ")}.`,
          },
        },
      ],
      default: [],
      validate: {
        validator(list) {
          return Array.isArray(list) && list.length <= MAX_PRODUCT_BADGES;
        },
        message: `At most ${MAX_PRODUCT_BADGES} badges are allowed per product.`,
      },
    },
    highlights: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: [
            MAX_HIGHLIGHT_LENGTH,
            `Each highlight must be ${MAX_HIGHLIGHT_LENGTH} characters or fewer.`,
          ],
        },
      ],
      default: [],
      validate: {
        validator(list) {
          return Array.isArray(list) && list.length <= MAX_PRODUCT_HIGHLIGHTS;
        },
        message: `At most ${MAX_PRODUCT_HIGHLIGHTS} highlights are allowed per product.`,
      },
    },
    featured: {
      type: Boolean,
      default: false,
    },
    featuredOrder: {
      type: Number,
      default: 0,
      min: [0, "Featured order must be 0 or greater."],
      max: [9999, "Featured order must be 9999 or lower."],
      validate: {
        validator(value) {
          return value === null || value === undefined || Number.isInteger(value);
        },
        message: "Featured order must be a whole number.",
      },
    },
    status: {
      type: String,
      enum: {
        values: PRODUCT_STATUSES,
        message: `Status must be one of: ${PRODUCT_STATUSES.join(", ")}.`,
      },
      default: "Draft",
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_document, returnedObject) => {
        // Wholesale pricing is private and must only be returned by explicit
        // admin serializers, never by default document serialization.
        delete returnedObject.wholesalePrice;
        delete returnedObject.__v;
        return returnedObject;
      },
    },
    toObject: {
      transform: (_document, returnedObject) => {
        delete returnedObject.wholesalePrice;
        delete returnedObject.__v;
        return returnedObject;
      },
    },
  },
);

productSchema.pre("validate", function normalizeProduct() {
  if (!this.slug && this.name) {
    this.slug = generateSlug(this.name);
  }

  if (Array.isArray(this.images) && this.images.length > 0) {
    let primaryAssigned = false;
    for (const image of this.images) {
      if (image.isPrimary && !primaryAssigned) {
        primaryAssigned = true;
      } else {
        image.isPrimary = false;
      }
    }
    if (!primaryAssigned) {
      this.images[0].isPrimary = true;
    }
  }

  if (this.status === "Active" && (!this.images || this.images.length === 0)) {
    this.invalidate(
      "images",
      "At least one image is required for active products.",
    );
  }

  if (this.salePrice !== null && this.salePrice !== undefined) {
    if (
      typeof this.retailPrice === "number" &&
      Number.isFinite(this.salePrice) &&
      this.salePrice >= this.retailPrice
    ) {
      this.invalidate("salePrice", "Sale price must be below the retail price.");
    }
  }

  if (this.saleStartDate && this.saleEndDate) {
    const start = new Date(this.saleStartDate).getTime();
    const end = new Date(this.saleEndDate).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end < start) {
      this.invalidate(
        "saleEndDate",
        "Sale end date must be on or after the sale start date.",
      );
    }
  }
});

// SKU and slug uniqueness indexes are created by `unique: true` above.
// Additional indexes below support catalogue filters (category, brand,
// status, and type are indexed at field level).
productSchema.index({ createdAt: -1 });
productSchema.index({ status: 1, featured: 1, featuredOrder: 1, createdAt: -1 });
productSchema.index({ status: 1, type: 1, createdAt: -1 });
productSchema.index({ badges: 1 });

const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);

module.exports = Product;
