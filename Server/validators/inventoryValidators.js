const {
  DEFAULT_INVENTORY_LIST_LIMIT,
  INVENTORY_STOCK_STATUSES,
  MAX_ADMIN_LIST_LIMIT,
  MAX_STOCK_QUANTITY,
} = require("../utils/catalogConstants");
const {
  hasOwn,
  isPlainObject,
  isValidObjectIdString,
  isValidSlug,
  parsePaginationQuery,
  readQueryParam,
} = require("./commonValidators");

const INVENTORY_SORT_OPTIONS = Object.freeze({
  newest: Object.freeze({ createdAt: -1, _id: -1 }),
  oldest: Object.freeze({ createdAt: 1, _id: 1 }),
  updated: Object.freeze({ updatedAt: -1, _id: -1 }),
  quantity_asc: Object.freeze({ quantity: 1, _id: 1 }),
  quantity_desc: Object.freeze({ quantity: -1, _id: 1 }),
});

const ADJUSTMENT_ACTIONS = Object.freeze(["increase", "decrease", "set"]);

function parseInventoryListQuery(query) {
  const source = isPlainObject(query) ? query : {};
  const errors = [];

  const pagination = parsePaginationQuery(source, {
    defaultLimit: DEFAULT_INVENTORY_LIST_LIMIT,
    maxLimit: MAX_ADMIN_LIST_LIMIT,
  });
  errors.push(...pagination.errors);

  const searchParam = readQueryParam(source, "search");
  if (searchParam.error) errors.push(searchParam.error);
  const search = searchParam.value || "";
  if (search.length > 100) {
    errors.push("search must be 100 characters or fewer.");
  }

  const stockStatusParam = readQueryParam(source, "stockStatus");
  let stockStatus = null;
  if (stockStatusParam.error) {
    errors.push(stockStatusParam.error);
  } else if (stockStatusParam.value) {
    const candidate = stockStatusParam.value.toLowerCase();
    if (!INVENTORY_STOCK_STATUSES.includes(candidate)) {
      errors.push(
        `stockStatus must be one of: ${INVENTORY_STOCK_STATUSES.join(", ")}.`,
      );
    } else {
      stockStatus = candidate;
    }
  }

  const categoryParam = readQueryParam(source, "category");
  let category = null;
  if (categoryParam.error) {
    errors.push(categoryParam.error);
  } else if (categoryParam.value) {
    const raw = categoryParam.value;
    if (isValidObjectIdString(raw)) {
      category = { type: "id", value: raw.toLowerCase() };
    } else if (isValidSlug(raw, 200)) {
      category = { type: "slug", value: raw.toLowerCase() };
    } else {
      errors.push("category must be a valid category id or slug.");
    }
  }

  const sortParam = readQueryParam(source, "sort");
  let sort = "newest";
  if (sortParam.error) {
    errors.push(sortParam.error);
  } else if (sortParam.value) {
    const candidate = sortParam.value.toLowerCase();
    if (!hasOwn(INVENTORY_SORT_OPTIONS, candidate)) {
      errors.push(
        `sort must be one of: ${Object.keys(INVENTORY_SORT_OPTIONS).join(", ")}.`,
      );
    } else {
      sort = candidate;
    }
  }

  if (errors.length > 0) return { errors, value: null };

  return {
    errors: [],
    value: {
      search,
      stockStatus,
      category,
      sort,
      sortOption: INVENTORY_SORT_OPTIONS[sort],
      page: pagination.value.page,
      limit: pagination.value.limit,
      skip: pagination.value.skip,
    },
  };
}

function isWholeNumberInRange(value, minimum) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= MAX_STOCK_QUANTITY
  );
}

function validateStockAdjustment(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};

  const rawAction = typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
  if (!rawAction) {
    errors.push("Adjustment action is required (increase, decrease, or set).");
  } else if (!ADJUSTMENT_ACTIONS.includes(rawAction)) {
    errors.push("Adjustment action must be increase, decrease, or set.");
  } else {
    value.action = rawAction;
  }

  if (body.amount === undefined || body.amount === null) {
    errors.push("Adjustment amount is required.");
  } else if (typeof body.amount !== "number" || !Number.isInteger(body.amount)) {
    errors.push("Adjustment amount must be a whole number.");
  } else if (body.amount > MAX_STOCK_QUANTITY) {
    errors.push(`Adjustment amount must not exceed ${MAX_STOCK_QUANTITY}.`);
  } else if (value.action === "set" && body.amount < 0) {
    errors.push("Stock quantity cannot be negative.");
  } else if ((value.action === "increase" || value.action === "decrease") && body.amount <= 0) {
    errors.push("Adjustment amount must be greater than 0.");
  } else if (value.action === undefined && body.amount < 0) {
    errors.push("Stock quantity cannot be negative.");
  } else {
    value.amount = body.amount;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

function validateStockSet(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};
  let provided = 0;

  if (hasOwn(body, "quantity") && body.quantity !== undefined) {
    provided += 1;
    if (!isWholeNumberInRange(body.quantity, 0)) {
      errors.push(
        `Quantity must be a whole number between 0 and ${MAX_STOCK_QUANTITY}.`,
      );
    } else {
      value.quantity = body.quantity;
    }
  }

  if (hasOwn(body, "lowStockThreshold") && body.lowStockThreshold !== undefined) {
    provided += 1;
    if (!isWholeNumberInRange(body.lowStockThreshold, 0)) {
      errors.push(
        `Low stock threshold must be a whole number between 0 and ${MAX_STOCK_QUANTITY}.`,
      );
    } else {
      value.lowStockThreshold = body.lowStockThreshold;
    }
  }

  if (provided === 0) {
    return {
      errors: [
        "Provide quantity and/or lowStockThreshold to update inventory.",
      ],
      value: null,
    };
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

module.exports = {
  INVENTORY_SORT_OPTIONS,
  parseInventoryListQuery,
  validateStockAdjustment,
  validateStockSet,
};
