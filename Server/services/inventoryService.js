const Inventory = require("../models/Inventory");
const Product = require("../models/Product");
const Category = require("../models/Category");
const AppError = require("../utils/AppError");
const { buildPagination } = require("../utils/httpResponses");
const { toInventoryItem } = require("../utils/serializers");
const {
  DEFAULT_LOW_STOCK_THRESHOLD,
  MAX_STOCK_QUANTITY,
} = require("../utils/catalogConstants");
const {
  escapeRegex,
  isValidObjectIdString,
} = require("../validators/commonValidators");

const INVENTORY_PRODUCT_POPULATE =
  "name sku brand type status retailPrice images category";

function assertProductId(productId) {
  if (!isValidObjectIdString(productId)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function resolveProductIdsForFilter({ search, category }) {
  const productFilter = {};

  if (category) {
    if (category.type === "id") {
      productFilter.category = category.value;
    } else {
      const foundCategory = await Category.findOne({ slug: category.value })
        .select("_id")
        .lean();
      if (!foundCategory) return [];
      productFilter.category = foundCategory._id;
    }
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    productFilter.$or = [
      { name: regex },
      { sku: regex },
      { brand: regex },
    ];
  }

  const products = await Product.find(productFilter).select("_id").lean();
  return products.map((product) => product._id);
}

async function listInventory(parsed) {
  const filter = {};

  if (parsed.search || parsed.category) {
    const productIds = await resolveProductIdsForFilter({
      search: parsed.search,
      category: parsed.category,
    });

    if (productIds.length === 0) {
      return {
        items: [],
        pagination: buildPagination({
          page: parsed.page,
          limit: parsed.limit,
          total: 0,
        }),
      };
    }

    filter.product = { $in: productIds };
  }

  if (parsed.stockStatus === "out_of_stock") {
    filter.quantity = 0;
  } else if (parsed.stockStatus === "low_stock") {
    filter.$expr = {
      $and: [
        { $gt: ["$quantity", 0] },
        { $lte: ["$quantity", "$lowStockThreshold"] },
      ],
    };
  } else if (parsed.stockStatus === "in_stock") {
    filter.$expr = { $gt: ["$quantity", "$lowStockThreshold"] };
  }

  const [documents, total] = await Promise.all([
    Inventory.find(filter)
      .populate("product", INVENTORY_PRODUCT_POPULATE)
      .sort(parsed.sortOption)
      .skip(parsed.skip)
      .limit(parsed.limit)
      .lean(),
    Inventory.countDocuments(filter),
  ]);

  return {
    items: documents.map(toInventoryItem),
    pagination: buildPagination({
      page: parsed.page,
      limit: parsed.limit,
      total,
    }),
  };
}

async function getInventoryByProductId(productId) {
  assertProductId(productId);

  const inventory = await Inventory.findOne({ product: productId })
    .populate("product", INVENTORY_PRODUCT_POPULATE)
    .lean();

  if (!inventory) {
    const productExists = await Product.exists({ _id: productId });
    if (!productExists) {
      throw new AppError("Product not found.", 404);
    }
    throw new AppError("Inventory record not found for this product.", 404);
  }

  return toInventoryItem(inventory);
}

async function ensureProductExists(productId) {
  const exists = await Product.exists({ _id: productId });
  if (!exists) {
    throw new AppError("Product not found.", 404);
  }
}

/**
 * Atomic stock adjustment.
 * - increase: $inc with upsert (creates a zero-based record if somehow missing)
 * - decrease: conditional $inc guarded by quantity >= amount inside MongoDB
 * - set: absolute $set
 */
async function adjustStock(productId, { action, amount }) {
  assertProductId(productId);
  await ensureProductExists(productId);

  if (action === "increase") {
    const updated = await Inventory.findOneAndUpdate(
      { product: productId },
      { $inc: { quantity: amount } },
      {
        returnDocument: "after",
        runValidators: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    )
      .populate("product", INVENTORY_PRODUCT_POPULATE)
      .lean();

    return toInventoryItem(updated);
  }

  if (action === "decrease") {
    const updated = await Inventory.findOneAndUpdate(
      { product: productId, quantity: { $gte: amount } },
      { $inc: { quantity: -amount } },
      { returnDocument: "after", runValidators: true },
    )
      .populate("product", INVENTORY_PRODUCT_POPULATE)
      .lean();

    if (!updated) {
      const current = await Inventory.findOne({ product: productId })
        .select("quantity")
        .lean();
      const available = current ? current.quantity : 0;
      throw new AppError(
        `Insufficient stock. Only ${available} unit(s) available.`,
        409,
      );
    }

    return toInventoryItem(updated);
  }

  // action === "set"
  if (amount < 0 || amount > MAX_STOCK_QUANTITY) {
    throw new AppError("Stock quantity is out of range.", 400);
  }

  const updated = await Inventory.findOneAndUpdate(
    { product: productId },
    { $set: { quantity: amount } },
    {
      returnDocument: "after",
      runValidators: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  )
    .populate("product", INVENTORY_PRODUCT_POPULATE)
    .lean();

  return toInventoryItem(updated);
}

/**
 * Sets an absolute quantity and/or low-stock threshold for a product's
 * inventory record (upserts when the product has no inventory record yet).
 */
async function setInventory(productId, updates) {
  assertProductId(productId);
  await ensureProductExists(productId);

  const setFields = {};
  if (updates.quantity !== undefined) setFields.quantity = updates.quantity;
  if (updates.lowStockThreshold !== undefined) {
    setFields.lowStockThreshold = updates.lowStockThreshold;
  }

  const updated = await Inventory.findOneAndUpdate(
    { product: productId },
    { $set: setFields },
    {
      returnDocument: "after",
      runValidators: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  )
    .populate("product", INVENTORY_PRODUCT_POPULATE)
    .lean();

  return toInventoryItem(updated);
}

module.exports = {
  DEFAULT_LOW_STOCK_THRESHOLD,
  adjustStock,
  getInventoryByProductId,
  listInventory,
  setInventory,
};
