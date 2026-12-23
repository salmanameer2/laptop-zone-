const {
  DEFAULT_INQUIRY_LIST_LIMIT,
  INQUIRY_STATUSES,
  INQUIRY_TYPES,
  MAX_ADMIN_LIST_LIMIT,
  MAX_ESTIMATED_QUANTITY,
  MAX_INTERNAL_NOTES_LENGTH,
} = require("../utils/catalogConstants");
const {
  hasOwn,
  isPlainObject,
  isValidObjectIdString,
  isValidPhoneNumber,
  matchEnum,
  normalizeEmail,
  normalizeString,
  parseBooleanQuery,
  parsePaginationQuery,
  readQueryParam,
} = require("./commonValidators");
const { isValidEmail } = require("./authValidators");

const INQUIRY_SORT_OPTIONS = Object.freeze({
  newest: Object.freeze({ createdAt: -1, _id: -1 }),
  oldest: Object.freeze({ createdAt: 1, _id: 1 }),
});

/**
 * Validates a public inquiry submission. Only customer-provided fields are
 * read; server-managed fields (status, isRead) can never be set by clients.
 */
function validateInquiryCreate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};

  const customerName = normalizeString(body.customerName);
  if (!customerName) {
    errors.push("Customer name is required.");
  } else if (customerName.length < 2) {
    errors.push("Customer name must be at least 2 characters.");
  } else if (customerName.length > 100) {
    errors.push("Customer name must be 100 characters or fewer.");
  } else {
    value.customerName = customerName;
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    errors.push("Email is required.");
  } else if (!isValidEmail(email)) {
    errors.push("A valid email address is required.");
  } else {
    value.email = email;
  }

  const phone = normalizeString(body.phone);
  if (!phone) {
    errors.push("Phone number is required.");
  } else if (!isValidPhoneNumber(phone)) {
    errors.push("A valid phone number is required.");
  } else {
    value.phone = phone;
  }

  if (
    body.inquiryType === undefined ||
    body.inquiryType === null ||
    body.inquiryType === ""
  ) {
    value.inquiryType = "General";
  } else {
    const inquiryType = matchEnum(body.inquiryType, INQUIRY_TYPES);
    if (!inquiryType) {
      errors.push(`Inquiry type must be one of: ${INQUIRY_TYPES.join(", ")}.`);
    } else {
      value.inquiryType = inquiryType;
    }
  }

  if (body.product === undefined || body.product === null || body.product === "") {
    value.product = null;
  } else if (
    typeof body.product !== "string" ||
    !isValidObjectIdString(body.product.trim())
  ) {
    errors.push("Product reference must be a valid product id.");
  } else {
    value.product = body.product.trim().toLowerCase();
  }

  function parseOptionalText(field, label, maxLength) {
    if (body[field] === undefined || body[field] === null) {
      value[field] = "";
      return;
    }
    if (typeof body[field] !== "string") {
      errors.push(`${label} must be a string.`);
      return;
    }
    const text = body[field].trim();
    if (text.length > maxLength) {
      errors.push(`${label} must be ${maxLength} characters or fewer.`);
      return;
    }
    value[field] = text;
  }

  parseOptionalText("contactPerson", "Contact person", 100);
  parseOptionalText("businessName", "Business name", 150);
  parseOptionalText("productOfInterest", "Product of interest", 160);

  if (body.whatsapp === undefined || body.whatsapp === null || body.whatsapp === "") {
    value.whatsapp = "";
  } else if (typeof body.whatsapp !== "string") {
    errors.push("WhatsApp number must be a string.");
  } else {
    const whatsapp = body.whatsapp.trim();
    if (whatsapp.length > 20 || !isValidPhoneNumber(whatsapp)) {
      errors.push("A valid WhatsApp number is required.");
    } else {
      value.whatsapp = whatsapp;
    }
  }

  if (
    body.estimatedQuantity === undefined ||
    body.estimatedQuantity === null ||
    body.estimatedQuantity === ""
  ) {
    value.estimatedQuantity = null;
  } else if (
    typeof body.estimatedQuantity !== "number" ||
    !Number.isInteger(body.estimatedQuantity) ||
    body.estimatedQuantity < 1 ||
    body.estimatedQuantity > MAX_ESTIMATED_QUANTITY
  ) {
    errors.push(
      `Estimated quantity must be a whole number between 1 and ${MAX_ESTIMATED_QUANTITY}.`,
    );
  } else {
    value.estimatedQuantity = body.estimatedQuantity;
  }

  const subject = normalizeString(body.subject);
  if (!subject) {
    errors.push("Subject is required.");
  } else if (subject.length < 2) {
    errors.push("Subject must be at least 2 characters.");
  } else if (subject.length > 150) {
    errors.push("Subject must be 150 characters or fewer.");
  } else {
    value.subject = subject;
  }

  const message = normalizeString(body.message);
  if (!message) {
    errors.push("Message is required.");
  } else if (message.length < 10) {
    errors.push("Message must be at least 10 characters.");
  } else if (message.length > 2000) {
    errors.push("Message must be 2000 characters or fewer.");
  } else {
    value.message = message;
  }

  return errors.length > 0 ? { errors, value: null } : { errors: [], value };
}

function parseInquiryListQuery(query) {
  const source = isPlainObject(query) ? query : {};
  const errors = [];

  const pagination = parsePaginationQuery(source, {
    defaultLimit: DEFAULT_INQUIRY_LIST_LIMIT,
    maxLimit: MAX_ADMIN_LIST_LIMIT,
  });
  errors.push(...pagination.errors);

  const searchParam = readQueryParam(source, "search");
  if (searchParam.error) errors.push(searchParam.error);
  const search = searchParam.value || "";
  if (search.length > 100) {
    errors.push("search must be 100 characters or fewer.");
  }

  const statusParam = readQueryParam(source, "status");
  let status = null;
  if (statusParam.error) {
    errors.push(statusParam.error);
  } else if (statusParam.value) {
    status = matchEnum(statusParam.value, INQUIRY_STATUSES);
    if (!status) {
      errors.push(`status must be one of: ${INQUIRY_STATUSES.join(", ")}.`);
    }
  }

  const typeParam = readQueryParam(source, "inquiryType");
  let inquiryType = null;
  if (typeParam.error) {
    errors.push(typeParam.error);
  } else if (typeParam.value) {
    inquiryType = matchEnum(typeParam.value, INQUIRY_TYPES);
    if (!inquiryType) {
      errors.push(
        `inquiryType must be one of: ${INQUIRY_TYPES.join(", ")}.`,
      );
    }
  }

  const readParam = readQueryParam(source, "isRead");
  let isRead;
  if (readParam.error) {
    errors.push(readParam.error);
  } else if (readParam.provided && readParam.value !== "") {
    const parsed = parseBooleanQuery(readParam.value);
    if (parsed === null) {
      errors.push("isRead must be true or false.");
    } else {
      isRead = parsed;
    }
  }

  const productParam = readQueryParam(source, "product");
  let product = null;
  if (productParam.error) {
    errors.push(productParam.error);
  } else if (productParam.value) {
    if (!isValidObjectIdString(productParam.value)) {
      errors.push("product must be a valid product id.");
    } else {
      product = productParam.value.toLowerCase();
    }
  }

  const sortParam = readQueryParam(source, "sort");
  let sort = "newest";
  if (sortParam.error) {
    errors.push(sortParam.error);
  } else if (sortParam.value) {
    const candidate = sortParam.value.toLowerCase();
    if (!hasOwn(INQUIRY_SORT_OPTIONS, candidate)) {
      errors.push(
        `sort must be one of: ${Object.keys(INQUIRY_SORT_OPTIONS).join(", ")}.`,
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
      status,
      inquiryType,
      isRead,
      product,
      sort,
      sortOption: INQUIRY_SORT_OPTIONS[sort],
      page: pagination.value.page,
      limit: pagination.value.limit,
      skip: pagination.value.skip,
    },
  };
}

function validateInquiryStatusUpdate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }
  if (body.status === undefined || body.status === null || body.status === "") {
    return { errors: ["Status is required."], value: null };
  }
  const status = matchEnum(body.status, INQUIRY_STATUSES);
  if (!status) {
    return {
      errors: [`Status must be one of: ${INQUIRY_STATUSES.join(", ")}.`],
      value: null,
    };
  }
  return { errors: [], value: { status } };
}

function validateInquiryReadUpdate(body) {
  if (body === undefined || body === null) {
    return { errors: [], value: { isRead: true } };
  }
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }
  if (body.isRead === undefined || body.isRead === null) {
    return { errors: [], value: { isRead: true } };
  }
  if (typeof body.isRead !== "boolean") {
    return { errors: ["isRead must be true or false."], value: null };
  }
  return { errors: [], value: { isRead: body.isRead } };
}

function validateInquiryNotesUpdate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }
  if (body.internalNotes === undefined || body.internalNotes === null) {
    return { errors: ["Internal notes field is required."], value: null };
  }
  if (typeof body.internalNotes !== "string") {
    return { errors: ["Internal notes must be a string."], value: null };
  }
  const notes = body.internalNotes.trim();
  if (notes.length > MAX_INTERNAL_NOTES_LENGTH) {
    return {
      errors: [
        `Internal notes must be ${MAX_INTERNAL_NOTES_LENGTH} characters or fewer.`,
      ],
      value: null,
    };
  }
  return { errors: [], value: { internalNotes: notes } };
}

module.exports = {
  parseInquiryListQuery,
  validateInquiryCreate,
  validateInquiryNotesUpdate,
  validateInquiryReadUpdate,
  validateInquiryStatusUpdate,
};
