const mongoose = require("mongoose");
const {
  DEFAULT_LOW_STOCK_THRESHOLD,
  MAX_STOCK_QUANTITY,
} = require("../utils/catalogConstants");

const inventorySchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product reference is required."],
      unique: true,
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required."],
      default: 0,
      min: [0, "Quantity cannot be negative."],
      max: [MAX_STOCK_QUANTITY, `Quantity must not exceed ${MAX_STOCK_QUANTITY}.`],
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: "Quantity must be a whole number.",
      },
    },
    lowStockThreshold: {
      type: Number,
      required: [true, "Low stock threshold is required."],
      default: DEFAULT_LOW_STOCK_THRESHOLD,
      min: [0, "Low stock threshold cannot be negative."],
      max: [
        MAX_STOCK_QUANTITY,
        `Low stock threshold must not exceed ${MAX_STOCK_QUANTITY}.`,
      ],
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: "Low stock threshold must be a whole number.",
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_document, returnedObject) => {
        delete returnedObject.__v;
        delete returnedObject.id;
        return returnedObject;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_document, returnedObject) => {
        delete returnedObject.__v;
        delete returnedObject.id;
        return returnedObject;
      },
    },
  },
);

inventorySchema.virtual("isOutOfStock").get(function computeOutOfStock() {
  return this.quantity === 0;
});

inventorySchema.virtual("isLowStock").get(function computeLowStock() {
  return this.quantity > 0 && this.quantity <= this.lowStockThreshold;
});

inventorySchema.virtual("stockStatus").get(function computeStockStatus() {
  if (this.quantity === 0) return "out_of_stock";
  if (this.quantity <= this.lowStockThreshold) return "low_stock";
  return "in_stock";
});

// The unique index on `product` guarantees one inventory record per product.
// Quantity is stored only here; Product documents never carry a stock field.

const Inventory =
  mongoose.models.Inventory || mongoose.model("Inventory", inventorySchema);

module.exports = Inventory;
