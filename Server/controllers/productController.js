const productService = require("../services/productService");
const AppError = require("../utils/AppError");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const { isValidObjectIdString } = require("../validators/commonValidators");
const {
  parseFeaturedProductsQuery,
  parseProductListQuery,
  validateProductCreate,
  validateProductUpdate,
} = require("../validators/productValidators");

function assertProductId(id) {
  if (!isValidObjectIdString(id)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function listPublicProducts(request, response) {
  const { errors, value } = parseProductListQuery(request.query, {
    admin: false,
  });
  if (errors.length > 0) return sendValidationError(response, errors);

  const { products, pagination } =
    await productService.listPublicProducts(value);

  return sendSuccess(response, {
    message: "Products retrieved successfully",
    data: products,
    pagination,
  });
}

async function getFeaturedProducts(request, response) {
  const { errors, value } = parseFeaturedProductsQuery(request.query);
  if (errors.length > 0) return sendValidationError(response, errors);

  const products = await productService.getFeaturedProducts(value);

  return sendSuccess(response, {
    message: "Featured products retrieved successfully",
    data: products,
  });
}

async function getPublicProduct(request, response) {
  const product = await productService.getPublicProductBySlug(
    request.params.slug,
  );

  return sendSuccess(response, {
    message: "Product retrieved successfully",
    data: product,
  });
}

async function listAdminProducts(request, response) {
  const { errors, value } = parseProductListQuery(request.query, {
    admin: true,
  });
  if (errors.length > 0) return sendValidationError(response, errors);

  const { products, pagination } =
    await productService.listAdminProducts(value);

  return sendSuccess(response, {
    message: "Products retrieved successfully",
    data: products,
    pagination,
  });
}

async function getAdminProduct(request, response) {
  assertProductId(request.params.id);

  const product = await productService.getAdminProductById(request.params.id);

  return sendSuccess(response, {
    message: "Product retrieved successfully",
    data: product,
  });
}

async function createProduct(request, response) {
  const { errors, value } = validateProductCreate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const product = await productService.createProduct(value);

  return sendSuccess(response, {
    statusCode: 201,
    message: "Product created successfully.",
    data: product,
  });
}

async function updateProduct(request, response) {
  assertProductId(request.params.id);

  const { errors, value } = validateProductUpdate(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const product = await productService.updateProduct(request.params.id, value);

  return sendSuccess(response, {
    message: "Product updated successfully.",
    data: product,
  });
}

async function deleteProduct(request, response) {
  assertProductId(request.params.id);

  const data = await productService.deleteProduct(request.params.id);

  return sendSuccess(response, {
    message: "Product deleted successfully.",
    data,
  });
}

module.exports = {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getFeaturedProducts,
  getPublicProduct,
  listAdminProducts,
  listPublicProducts,
  updateProduct,
};
