const Category = require("../models/Category");
const Product = require("../models/Product");
const { cleanupRemovedImages } = require("./cloudinaryService");
const AppError = require("../utils/AppError");
const { mapDuplicateKeyError } = require("../utils/mongoErrors");
const { runInTransaction } = require("../utils/transactions");
const { toCategory } = require("../utils/serializers");
const {
  escapeRegex,
  generateSlug,
  isValidObjectIdString,
  isValidSlug,
} = require("../validators/commonValidators");
const {
  extractCategoryFields,
  validateCategoryCreate,
} = require("../validators/categoryValidators");

function duplicateCategoryError(error) {
  return mapDuplicateKeyError(
    error,
    { slug: "A category with this slug already exists." },
    "A category with those details already exists.",
  );
}

async function attachProductCounts(
  categories,
  { activeOnly, includePrivateFields },
) {
  if (categories.length === 0) return [];

  const ids = categories.map((category) => category._id);
  const match = { category: { $in: ids } };
  if (activeOnly) match.status = "Active";

  const counts = await Product.aggregate([
    { $match: match },
    { $group: { _id: "$category", count: { $sum: 1 } } },
  ]);

  const countByCategory = new Map(
    counts.map((entry) => [String(entry._id), entry.count]),
  );

  return categories.map((category) =>
    toCategory(category, {
      productCount: countByCategory.get(String(category._id)) || 0,
      includePrivateFields,
    }),
  );
}

async function listCategories(parsed) {
  const filter = {};

  if (!parsed.admin) {
    filter.status = "Active";
  } else {
    if (parsed.status) filter.status = parsed.status;
    if (parsed.search) {
      filter.name = new RegExp(escapeRegex(parsed.search), "i");
    }
  }

  if (parsed.type) filter.type = parsed.type;

  const categories = await Category.find(filter).sort({ name: 1, _id: 1 }).lean();

  return attachProductCounts(categories, {
    activeOnly: !parsed.admin,
    includePrivateFields: parsed.admin,
  });
}

async function getPublicCategoryBySlug(slug) {
  if (!isValidSlug(slug, 200)) {
    throw new AppError("Category not found.", 404);
  }

  const category = await Category.findOne({
    slug: slug.toLowerCase(),
    status: "Active",
  }).lean();

  if (!category) {
    throw new AppError("Category not found.", 404);
  }

  const productCount = await Product.countDocuments({
    category: category._id,
    status: "Active",
  });

  return toCategory(category, {
    productCount,
    includePrivateFields: false,
  });
}

async function getAdminCategoryById(categoryId) {
  if (!isValidObjectIdString(categoryId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const category = await Category.findById(categoryId).lean();
  if (!category) {
    throw new AppError("Category not found.", 404);
  }

  const productCount = await Product.countDocuments({ category: category._id });

  return toCategory(category, {
    productCount,
    includePrivateFields: true,
  });
}

async function createCategory(payload) {
  const slugExists = await Category.exists({ slug: payload.slug });
  if (slugExists) {
    throw new AppError("A category with this slug already exists.", 409);
  }

  try {
    const created = await Category.create(payload);
    return toCategory(created, {
      productCount: 0,
      includePrivateFields: true,
    });
  } catch (error) {
    const duplicateError = duplicateCategoryError(error);
    if (duplicateError) throw duplicateError;
    throw error;
  }
}

async function updateCategory(categoryId, updates) {
  if (!isValidObjectIdString(categoryId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const existing = await Category.findById(categoryId).lean();
  if (!existing) {
    throw new AppError("Category not found.", 404);
  }

  const normalizedUpdates = { ...updates };

  if (normalizedUpdates.name !== undefined && normalizedUpdates.slug === undefined) {
    normalizedUpdates.slug = generateSlug(normalizedUpdates.name);
  }

  const merged = {
    ...extractCategoryFields(existing),
    ...normalizedUpdates,
  };

  const { errors, value } = validateCategoryCreate(merged);
  if (errors.length > 0) {
    throw new AppError("Validation failed.", 400, { errors });
  }

  const slugExists = await Category.exists({
    slug: value.slug,
    _id: { $ne: categoryId },
  });
  if (slugExists) {
    throw new AppError("A category with this slug already exists.", 409);
  }

  try {
    const updated = await Category.findByIdAndUpdate(
      categoryId,
      { $set: value },
      { returnDocument: "after", runValidators: true },
    ).lean();

    if (!updated) {
      throw new AppError("Category not found.", 404);
    }

    const productCount = await Product.countDocuments({ category: categoryId });

    // Persist first, then remove any replaced/removed Cloudinary asset.
    await cleanupRemovedImages([existing.image || {}], [value.image || {}], {
      kind: "category",
    });

    return toCategory(updated, {
      productCount,
      includePrivateFields: true,
    });
  } catch (error) {
    const duplicateError = duplicateCategoryError(error);
    if (duplicateError) throw duplicateError;
    throw error;
  }
}

async function deleteCategory(categoryId) {
  if (!isValidObjectIdString(categoryId)) {
    throw new AppError("Invalid identifier.", 400);
  }

  const existing = await Category.findById(categoryId)
    .select("_id name image")
    .lean();
  if (!existing) {
    throw new AppError("Category not found.", 404);
  }

  const deleted = await runInTransaction(async (session) => {
    const options = session ? { session } : {};

    // Re-check inside the transaction when supported so a product cannot be
    // assigned to this category between the check and the delete.
    const productCount = await Product.countDocuments(
      { category: categoryId },
      options,
    );
    if (productCount > 0) {
      throw new AppError(
        "Cannot delete this category because products are still assigned to it. Reassign or delete those products first.",
        409,
      );
    }

    const result = await Category.deleteOne({ _id: categoryId }, options);
    if (result && result.deletedCount === 0) {
      throw new AppError("Category not found.", 404);
    }

    return true;
  });

  if (!deleted) {
    throw new AppError("Category not found.", 404);
  }

  // Clean up the category image only after the database deletion committed.
  await cleanupRemovedImages([existing.image || {}], [], { kind: "category" });

  return { id: String(existing._id) };
}

module.exports = {
  createCategory,
  deleteCategory,
  getAdminCategoryById,
  getPublicCategoryBySlug,
  listCategories,
  updateCategory,
};
