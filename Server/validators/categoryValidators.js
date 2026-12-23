const {
  CATEGORY_STATUSES,
  CATEGORY_TYPES,
} = require("../utils/catalogConstants");
const {
  generateSlug,
  hasOwn,
  isAllowedImageUrl,
  isPlainObject,
  isValidSlug,
  matchEnum,
  readQueryParam,
} = require("./commonValidators");

const SLUG_MAX_LENGTH = 200;
const CATEGORY_UPDATE_FIELDS = Object.freeze([
  "name",
  "slug",
  "description",
  "type",
  "image",
  "status",
]);

function parseName(raw, errors, value) {
  if (typeof raw !== "string") {
    errors.push("Category name is required.");
    return;
  }
  const name = raw.trim();
  if (!name) {
    errors.push("Category name is required.");
  } else if (name.length < 2) {
    errors.push("Category name must be at least 2 characters.");
  } else if (name.length > 80) {
    errors.push("Category name must be 80 characters or fewer.");
  } else {
    value.name = name;
  }
}

function parseSlug(raw, errors, value) {
  if (raw === undefined || raw === null || raw === "") return;
  if (typeof raw !== "string") {
    errors.push("Slug must be a string.");
    return;
  }
  const slug = raw.trim().toLowerCase();
  if (!slug) return;
  if (!isValidSlug(slug, SLUG_MAX_LENGTH)) {
    errors.push(
      "Slug must contain only lowercase letters, numbers, and hyphens (max 200 characters).",
    );
    return;
  }
  value.slug = slug;
}

function parseDescription(raw, errors, value) {
  if (raw === undefined || raw === null) {
    value.description = "";
    return;
  }
  if (typeof raw !== "string") {
    errors.push("Description must be a string.");
    return;
  }
  const description = raw.trim();
  if (description.length > 500) {
    errors.push("Description must be 500 characters or fewer.");
    return;
  }
  value.description = description;
}

function parseType(raw, errors, value) {
  const type = matchEnum(raw, CATEGORY_TYPES);
  if (!type) {
    errors.push(`Type must be one of: ${CATEGORY_TYPES.join(", ")}.`);
    return;
  }
  value.type = type;
}

function parseStatus(raw, errors, value) {
  const status = matchEnum(raw, CATEGORY_STATUSES);
  if (!status) {
    errors.push(`Status must be one of: ${CATEGORY_STATUSES.join(", ")}.`);
    return;
  }
  value.status = status;
}

function parseImage(raw, errors) {
  const image = { url: "", publicId: "", alt: "" };
  if (raw === undefined || raw === null) return image;
  if (!isPlainObject(raw)) {
    errors.push("Image must be an object.");
    return image;
  }

  if (raw.url !== undefined && raw.url !== null) {
    if (typeof raw.url !== "string") {
      errors.push("Image URL must be a string.");
    } else {
      const url = raw.url.trim();
      if (url && !isAllowedImageUrl(url)) {
        errors.push(
          "Image URL must be an http(s) URL or a local path starting with /.",
        );
      } else {
        image.url = url;
      }
    }
  }

  if (raw.publicId !== undefined && raw.publicId !== null) {
    if (typeof raw.publicId !== "string") {
      errors.push("Image public ID must be a string.");
    } else {
      const publicId = raw.publicId.trim();
      if (publicId.length > 200) {
        errors.push("Image public ID must be 200 characters or fewer.");
      } else {
        image.publicId = publicId;
      }
    }
  }

  if (raw.alt !== undefined && raw.alt !== null) {
    if (typeof raw.alt !== "string") {
      errors.push("Image alt text must be a string.");
    } else {
      const alt = raw.alt.trim();
      if (alt.length > 200) {
        errors.push("Image alt text must be 200 characters or fewer.");
      } else {
        image.alt = alt;
      }
    }
  }

  return image;
}

function validateCategoryCreate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};

  parseName(body.name, errors, value);
  parseSlug(body.slug, errors, value);
  parseDescription(body.description, errors, value);
  parseType(body.type, errors, value);
  value.image = parseImage(body.image, errors);

  if (body.status === undefined || body.status === null || body.status === "") {
    value.status = "Active";
  } else {
    parseStatus(body.status, errors, value);
  }

  if (!value.slug) {
    const generated = generateSlug(value.name || "");
    if (!generated) {
      errors.push("A slug is required.");
    } else {
      value.slug = generated;
    }
  }

  return errors.length > 0 ? { errors, value: null } : { errors: [], value };
}

function validateCategoryUpdate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};
  const has = (key) => hasOwn(body, key) && body[key] !== undefined;

  if (!CATEGORY_UPDATE_FIELDS.some((key) => has(key))) {
    return {
      errors: ["At least one category field must be provided for update."],
      value: null,
    };
  }

  if (has("name")) parseName(body.name, errors, value);
  if (has("slug")) parseSlug(body.slug, errors, value);
  if (has("description")) parseDescription(body.description, errors, value);
  if (has("type")) parseType(body.type, errors, value);
  if (has("image")) value.image = parseImage(body.image, errors);
  if (has("status")) parseStatus(body.status, errors, value);

  return errors.length > 0 ? { errors, value: null } : { errors: [], value };
}

function extractCategoryFields(category) {
  const image = category.image || {};
  return {
    name: category.name,
    slug: category.slug,
    description: category.description || "",
    type: category.type,
    image: {
      url: image.url || "",
      publicId: image.publicId || "",
      alt: image.alt || "",
    },
    status: category.status || "Active",
  };
}

function parseCategoryListQuery(query, { admin = false } = {}) {
  const source = isPlainObject(query) ? query : {};
  const errors = [];

  const typeParam = readQueryParam(source, "type");
  let type = null;
  if (typeParam.error) {
    errors.push(typeParam.error);
  } else if (typeParam.value) {
    type = matchEnum(typeParam.value, CATEGORY_TYPES);
    if (!type) {
      errors.push(`type must be one of: ${CATEGORY_TYPES.join(", ")}.`);
    }
  }

  let status = null;
  let search = "";
  if (admin) {
    const statusParam = readQueryParam(source, "status");
    if (statusParam.error) {
      errors.push(statusParam.error);
    } else if (statusParam.value) {
      status = matchEnum(statusParam.value, CATEGORY_STATUSES);
      if (!status) {
        errors.push(`status must be one of: ${CATEGORY_STATUSES.join(", ")}.`);
      }
    }

    const searchParam = readQueryParam(source, "search");
    if (searchParam.error) {
      errors.push(searchParam.error);
    } else {
      search = searchParam.value || "";
      if (search.length > 100) {
        errors.push("search must be 100 characters or fewer.");
      }
    }
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value: { admin, type, status, search } };
}

module.exports = {
  extractCategoryFields,
  parseCategoryListQuery,
  validateCategoryCreate,
  validateCategoryUpdate,
};
