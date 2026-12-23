const categoryService = require("../services/categoryService");
const AppError = require("../utils/AppError");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const { isValidObjectIdString } = require("../validators/commonValidators");
const {
  parseCategoryListQuery,
  validateCategoryCreate,
  validateCategoryUpdate,
} = require("../validators/categoryValidators");

function assertCategoryId(id) {
  if (!isValidObjectIdString(id)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function listPublicCategories(request, response) {
  const { errors, value } = parseCategoryListQuery(request.query, {
    admin: false,
  });
  if (errors.length > 0) return sendValidationError(response, errors);

  const categories = await categoryService.listCategories(value);

  return sendSuccess(response, {
    message: "Categories retrieved successfully",
    data: categories,
  });
}

async function getPublicCategory(request, response) {
  const category = await categoryService.getPublicCategoryBySlug(
    request.params.slug,
  );

  return sendSuccess(response, {
    message: "Category retrieved successfully",
    data: category,
  });
}

async function listAdminCategories(request, response) {
  const { errors, value } = parseCategoryListQuery(request.query, {
    admin: true,
  });
  if (errors.length > 0) return sendValidationError(response, errors);

  const categories = await categoryService.listCategories(value);

  return sendSuccess(response, {
    message: "Categories retrieved successfully",
    data: categories,
  });
}

async function getAdminCategory(request, response) {
  assertCategoryId(request.params.id);

  const category = await categoryService.getAdminCategoryById(request.params.id);

  return sendSuccess(response, {
    message: "Category retrieved successfully",
    data: category,
  });
}

async function createCategory(request, response) {
  const { errors, value } = validateCategoryCreate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const category = await categoryService.createCategory(value);

  return sendSuccess(response, {
    statusCode: 201,
    message: "Category created successfully.",
    data: category,
  });
}

async function updateCategory(request, response) {
  assertCategoryId(request.params.id);

  const { errors, value } = validateCategoryUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const category = await categoryService.updateCategory(
    request.params.id,
    value,
  );

  return sendSuccess(response, {
    message: "Category updated successfully.",
    data: category,
  });
}

async function deleteCategory(request, response) {
  assertCategoryId(request.params.id);

  const data = await categoryService.deleteCategory(request.params.id);

  return sendSuccess(response, {
    message: "Category deleted successfully.",
    data,
  });
}

module.exports = {
  createCategory,
  deleteCategory,
  getAdminCategory,
  getPublicCategory,
  listAdminCategories,
  listPublicCategories,
  updateCategory,
};
