const inventoryService = require("../services/inventoryService");
const AppError = require("../utils/AppError");
const {
  sendSuccess,
  sendValidationError,
} = require("../utils/httpResponses");
const { isValidObjectIdString } = require("../validators/commonValidators");
const {
  parseInventoryListQuery,
  validateStockAdjustment,
  validateStockSet,
} = require("../validators/inventoryValidators");

function assertProductId(productId) {
  if (!isValidObjectIdString(productId)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function listInventory(request, response) {
  const { errors, value } = parseInventoryListQuery(request.query);
  if (errors.length > 0) return sendValidationError(response, errors);

  const { items, pagination } = await inventoryService.listInventory(value);

  return sendSuccess(response, {
    message: "Inventory retrieved successfully",
    data: items,
    pagination,
  });
}

async function getInventory(request, response) {
  assertProductId(request.params.productId);

  const inventory = await inventoryService.getInventoryByProductId(
    request.params.productId,
  );

  return sendSuccess(response, {
    message: "Inventory retrieved successfully",
    data: inventory,
  });
}

async function adjustInventory(request, response) {
  assertProductId(request.params.productId);

  const { errors, value } = validateStockAdjustment(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const inventory = await inventoryService.adjustStock(
    request.params.productId,
    value,
  );

  return sendSuccess(response, {
    message: "Stock adjusted successfully.",
    data: inventory,
  });
}

async function setInventory(request, response) {
  assertProductId(request.params.productId);

  const { errors, value } = validateStockSet(request.body);
  if (errors.length > 0) return sendValidationError(response, errors);

  const inventory = await inventoryService.setInventory(
    request.params.productId,
    value,
  );

  return sendSuccess(response, {
    message: "Inventory updated successfully.",
    data: inventory,
  });
}

module.exports = {
  adjustInventory,
  getInventory,
  listInventory,
  setInventory,
};
