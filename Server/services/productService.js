const Product = require("../models/Product");
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");
const { cleanupRemovedImages } = require("./cloudinaryService");
const AppError = require("../utils/AppError");
const { mapDuplicateKeyError } = require("../utils/mongoErrors");
const { buildPagination } = require("../utils/httpResponses");
const { runInTransaction } = require("../utils/transactions");
const {
  toAdminProduct,
  toPublicProduct,
} = require("../utils/serializers");
const {
  escapeRegex,
  generateSlug,
  isValidObjectIdString,
  isValidSlug,
} = require("../validators/commonValidators");
const {
  extractProductFields,
  parseProductListQuery,
  validateProductCreate,
} = require("../validators/productValidators");

const PUBLIC_PRODUCT_SELECT =
  "name slug sku brand category type condition shortDescription description specifications retailPrice salePrice saleStartDate saleEndDate badges highlights images featured createdAt updatedAt";
const ADMIN_PRODUCT_SELECT = `${PUBLIC_PRODUCT_SELECT} wholesalePrice status featuredOrder`;
const PUBLIC_CATEGORY_POPULATE = "name slug type";

function duplicateProductError(error) {
  return mapDuplicateKeyError(
    error,
    {
      sku: "A product with this SKU already exists.",
      slug: "A product with this slug already exists.",
    },
    "A product with those details already exists.",
  );
}

async function resolveCategoryFilter(category) {
  if (!category) return { valid: true, categoryId: null };

  if (category.type === "id") {
    return { valid: true, categoryId: category.value };
  }

  const found = await Category.findOne({ slug: category.value })
    .select("_id")
    .lean();
  if (!found) return { valid: true, categoryId: null, empty: true };
  return { valid: true, categoryId: String(found._id) };
}

/**
 * Builds a MongoDB filter exclusively from allowlisted, validated values.
 * Never accepts raw request objects.
 */
async function buildProductFilter(parsed) {
  const filter = {};

  if (!parsed.admin) {
    filter.status = "Active";
  } else if (parsed.status) {
    filter.status = parsed.status;
  }

  if (parsed.search) {
    const regex = new RegExp(escapeRegex(parsed.search), "i");
    filter.$or = [
      { name: regex },
      { brand: regex },
      { sku: regex },
      { shortDescription: regex },
    ];
  }

  if (parsed.category) {
    const resolved = await resolveCategoryFilter(parsed.category);
    if (resolved.empty) return null;
    filter.category = resolved.categoryId;
  }

  if (parsed.brand) {
    filter.brand = new RegExp(`^${escapeRegex(parsed.brand)}$`, "i");
  }
  if (parsed.condition) filter.condition = parsed.condition;
  if (parsed.type) filter.type = parsed.type;
  if (parsed.featured !== undefined) filter.featured = parsed.featured;
  if (parsed.badge) filter.badges = parsed.badge;

  if (parsed.onSale !== undefined) {
    const saleCondition = {
      $and: [
        { $ne: ["$salePrice", null] },
        { $gt: ["$salePrice", 0] },
        { $lt: ["$salePrice", "$retailPrice"] },
        {
          $or: [
            { $eq: ["$saleStartDate", null] },
            { $lte: ["$saleStartDate", new Date()] },
          ],
        },
        {
          $or: [
            { $eq: ["$saleEndDate", null] },
            { $gte: ["$saleEndDate", new Date()] },
          ],
        },
      ],
    };
    filter.$expr = parsed.onSale ? saleCondition : { $not: [saleCondition] };
  }

  if (parsed.minPrice !== null || parsed.maxPrice !== null) {
    filter.retailPrice = {};
    if (parsed.minPrice !== null) filter.retailPrice.$gte = parsed.minPrice;
    if (parsed.maxPrice !== null) filter.retailPrice.$lte = parsed.maxPrice;
  }

  if (parsed.inStock !== undefined) {
    const inStockProductIds = await Inventory.distinct("product", {
      quantity: { $gt: 0 },
    });
    filter._id = parsed.inStock
      ? { $in: inStockProductIds }
      : { $nin: inStockProductIds };
  }

  return filter;
}

async function listProducts(parsed) {
  const filter = await buildProductFilter(parsed);

  if (!filter) {
    return {
      products: [],
      pagination: buildPagination({
        page: parsed.page,
        limit: parsed.limit,
        total: 0,
      }),
    };
  }

  const select = parsed.admin ? ADMIN_PRODUCT_SELECT : PUBLIC_PRODUCT_SELECT;
  const serializer = parsed.admin ? toAdminProduct : toPublicProduct;

  const [documents, total] = await Promise.all([
    Product.find(filter)
      .select(select)
      .populate("category", PUBLIC_CATEGORY_POPULATE)
      .sort(parsed.sortOption)
      .skip(parsed.skip)
      .limit(parsed.limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products: documents.map(serializer),
    pagination: buildPagination({
      page: parsed.page,
      limit: parsed.limit,
      total,
    }),
  };
}

async function listPublicProducts(parsed) {
  return listProducts({ ...parsed, admin: false });
}

async function listAdminProducts(parsed) {
  return listProducts({ ...parsed, admin: true });
}

async function getFeaturedProducts({ limit }) {
  const products = await Product.find({ status: "Active", featured: true })
    .select(PUBLIC_PRODUCT_SELECT)
    .populate("category", PUBLIC_CATEGORY_POPULATE)
    .sort({ featuredOrder: 1, createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();

  return products.map(toPublicProduct);
}

async function getPublicProductBySlug(slug) {
  if (!isValidSlug(slug, 200)) {
    throw new AppError("Product not found.", 404);
  }

  const product = await Product.findOne({
    slug: slug.toLowerCase(),
    status: "Active",
  })
    .select(PUBLIC_PRODUCT_SELECT)
    .populate("category", PUBLIC_CATEGORY_POPULATE)
    .lean();

  if (!product) {
    throw new AppError("Product not found.", 404);
  }

  return toPublicProduct(product);
}

async function getAdminProductById(productId) {
  if (!isValidObjectIdString(productId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const product = await Product.findById(productId)
    .select(ADMIN_PRODUCT_SELECT)
    .populate("category", PUBLIC_CATEGORY_POPULATE)
    .lean();

  if (!product) {
    throw new AppError("Product not found.", 404);
  }

  return toAdminProduct(product);
}

async function createProduct(payload) {
  const categoryExists = await Category.exists({ _id: payload.category });
  if (!categoryExists) {
    throw new AppError("Selected category does not exist.", 400);
  }

  const skuExists = await Product.exists({ sku: payload.sku });
  if (skuExists) {
    throw new AppError("A product with this SKU already exists.", 409);
  }

  const slugExists = await Product.exists({ slug: payload.slug });
  if (slugExists) {
    throw new AppError("A product with this slug already exists.", 409);
  }

  const { inventory: inventoryInput, ...productData } = payload;

  try {
    const created = await runInTransaction(async (session) => {
      // Mongoose requires an array when a session is passed to Model.create.
      let product;
      if (session) {
        [product] = await Product.create([productData], { session });
      } else {
        product = await Product.create(productData);
      }

      try {
        const inventoryRecord = {
          product: product._id,
          quantity: inventoryInput.quantity,
          lowStockThreshold: inventoryInput.lowStockThreshold,
        };
        if (session) {
          await Inventory.create([inventoryRecord], { session });
        } else {
          await Inventory.create(inventoryRecord);
        }
      } catch (error) {
        if (!session) {
          // Standalone MongoDB fallback: compensate for the failed second
          // write so no product exists without an inventory record.
          await Product.deleteOne({ _id: product._id }).catch(() => {});
        }
        throw error;
      }

      return product;
    });

    return toAdminProduct(created);
  } catch (error) {
    const duplicateError = duplicateProductError(error);
    if (duplicateError) throw duplicateError;
    throw error;
  }
}

async function updateProduct(productId, updates) {
  if (!isValidObjectIdString(productId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const existing = await Product.findById(productId).lean();
  if (!existing) {
    throw new AppError("Product not found.", 404);
  }

  const normalizedUpdates = { ...updates };

  // Changing the name without an explicit slug regenerates the slug.
  if (normalizedUpdates.name !== undefined && normalizedUpdates.slug === undefined) {
    normalizedUpdates.slug = generateSlug(normalizedUpdates.name);
  }

  const merged = {
    ...extractProductFields(existing),
    ...normalizedUpdates,
  };

  const { errors, value } = validateProductCreate(merged);
  if (errors.length > 0) {
    throw new AppError("Validation failed.", 400, { errors });
  }

  const { inventory: _ignoredInventory, ...finalFields } = value;

  const categoryExists = await Category.exists({ _id: finalFields.category });
  if (!categoryExists) {
    throw new AppError("Selected category does not exist.", 400);
  }

  const skuExists = await Product.exists({
    sku: finalFields.sku,
    _id: { $ne: productId },
  });
  if (skuExists) {
    throw new AppError("A product with this SKU already exists.", 409);
  }

  const slugExists = await Product.exists({
    slug: finalFields.slug,
    _id: { $ne: productId },
  });
  if (slugExists) {
    throw new AppError("A product with this slug already exists.", 409);
  }

  try {
    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: finalFields },
      { returnDocument: "after", runValidators: true },
    )
      .populate("category", PUBLIC_CATEGORY_POPULATE)
      .lean();

    if (!updated) {
      throw new AppError("Product not found.", 404);
    }

    // The database write has succeeded. Only now is it safe to remove
    // Cloudinary assets that were replaced or removed by this update.
    await cleanupRemovedImages(existing.images, finalFields.images, {
      kind: "product",
    });

    return toAdminProduct(updated);
  } catch (error) {
    const duplicateError = duplicateProductError(error);
    if (duplicateError) throw duplicateError;
    throw error;
  }
}

async function deleteProduct(productId) {
  if (!isValidObjectIdString(productId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const existing = await Product.findById(productId)
    .select("_id name sku images")
    .lean();
  if (!existing) {
    throw new AppError("Product not found.", 404);
  }

  await runInTransaction(async (session) => {
    const options = session ? { session } : {};

    await Product.deleteOne({ _id: productId }, options);
    await Inventory.deleteOne({ product: productId }, options);
    // Preserve inquiry history while clearing the reference to the deleted
    // product so no dangling product references remain.
    await Inquiry.updateMany(
      { product: productId },
      { $set: { product: null } },
      options,
    );
  });

  // Clean up Cloudinary assets only after the product deletion committed.
  await cleanupRemovedImages(existing.images, [], { kind: "product" });

  return { id: String(existing._id) };
}

// Re-exported for controllers to validate admin list queries consistently.
module.exports = {
  createProduct,
  deleteProduct,
  getAdminProductById,
  getFeaturedProducts,
  getPublicProductBySlug,
  listAdminProducts,
  listPublicProducts,
  parseProductListQuery,
  updateProduct,
};
