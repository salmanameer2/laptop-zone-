const Inquiry = require("../models/Inquiry");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const { buildPagination } = require("../utils/httpResponses");
const {
  toInquiry,
  toPublicInquiryReceipt,
} = require("../utils/serializers");
const {
  escapeRegex,
  isValidObjectIdString,
} = require("../validators/commonValidators");

const INQUIRY_PRODUCT_POPULATE = "name slug sku";

function assertInquiryId(inquiryId) {
  if (!isValidObjectIdString(inquiryId)) {
    throw new AppError("Invalid identifier.", 400);
  }
}

async function createInquiry(payload) {
  if (payload.product) {
    const product = await Product.exists({
      _id: payload.product,
      status: "Active",
    });
    if (!product) {
      throw new AppError("Selected product is not available.", 400);
    }
  }

  // Server-managed fields are always assigned explicitly; nothing from the
  // request body can influence status, isRead, or any other admin field.
  const inquiry = await Inquiry.create({
    customerName: payload.customerName,
    contactPerson: payload.contactPerson || "",
    businessName: payload.businessName || "",
    email: payload.email,
    phone: payload.phone,
    whatsapp: payload.whatsapp || "",
    inquiryType: payload.inquiryType,
    product: payload.product || null,
    productOfInterest: payload.productOfInterest || "",
    estimatedQuantity: payload.estimatedQuantity ?? null,
    subject: payload.subject,
    message: payload.message,
    internalNotes: "",
    status: "New",
    isRead: false,
  });

  return toPublicInquiryReceipt(inquiry);
}

async function listInquiries(parsed) {
  const filter = {};

  if (parsed.status) filter.status = parsed.status;
  if (parsed.inquiryType) filter.inquiryType = parsed.inquiryType;
  if (parsed.isRead !== undefined) filter.isRead = parsed.isRead;
  if (parsed.product) filter.product = parsed.product;

  if (parsed.search) {
    const regex = new RegExp(escapeRegex(parsed.search), "i");
    filter.$or = [
      { customerName: regex },
      { contactPerson: regex },
      { businessName: regex },
      { email: regex },
      { phone: regex },
      { whatsapp: regex },
      { productOfInterest: regex },
      { subject: regex },
      { message: regex },
    ];
  }

  const [documents, total] = await Promise.all([
    Inquiry.find(filter)
      .select("+internalNotes")
      .populate("product", INQUIRY_PRODUCT_POPULATE)
      .sort(parsed.sortOption)
      .skip(parsed.skip)
      .limit(parsed.limit)
      .lean(),
    Inquiry.countDocuments(filter),
  ]);

  return {
    inquiries: documents.map(toInquiry),
    pagination: buildPagination({
      page: parsed.page,
      limit: parsed.limit,
      total,
    }),
  };
}

async function getInquiryById(inquiryId) {
  assertInquiryId(inquiryId);

  const inquiry = await Inquiry.findById(inquiryId)
    .select("+internalNotes")
    .populate("product", INQUIRY_PRODUCT_POPULATE)
    .lean();

  if (!inquiry) {
    throw new AppError("Inquiry not found.", 404);
  }

  return toInquiry(inquiry);
}

async function updateInquiryStatus(inquiryId, status) {
  assertInquiryId(inquiryId);

  const updated = await Inquiry.findByIdAndUpdate(
    inquiryId,
    { $set: { status } },
    { returnDocument: "after", runValidators: true },
  )
    .select("+internalNotes")
    .populate("product", INQUIRY_PRODUCT_POPULATE)
    .lean();

  if (!updated) {
    throw new AppError("Inquiry not found.", 404);
  }

  return toInquiry(updated);
}

async function updateInquiryReadStatus(inquiryId, isRead) {
  assertInquiryId(inquiryId);

  const updated = await Inquiry.findByIdAndUpdate(
    inquiryId,
    { $set: { isRead } },
    { returnDocument: "after", runValidators: true },
  )
    .select("+internalNotes")
    .populate("product", INQUIRY_PRODUCT_POPULATE)
    .lean();

  if (!updated) {
    throw new AppError("Inquiry not found.", 404);
  }

  return toInquiry(updated);
}

async function updateInquiryNotes(inquiryId, internalNotes) {
  assertInquiryId(inquiryId);

  const updated = await Inquiry.findByIdAndUpdate(
    inquiryId,
    { $set: { internalNotes } },
    { returnDocument: "after", runValidators: true },
  )
    .select("+internalNotes")
    .populate("product", INQUIRY_PRODUCT_POPULATE)
    .lean();

  if (!updated) {
    throw new AppError("Inquiry not found.", 404);
  }

  return toInquiry(updated);
}

async function deleteInquiry(inquiryId) {
  assertInquiryId(inquiryId);

  const deleted = await Inquiry.findByIdAndDelete(inquiryId).lean();
  if (!deleted) {
    throw new AppError("Inquiry not found.", 404);
  }

  return { id: String(deleted._id) };
}

module.exports = {
  createInquiry,
  deleteInquiry,
  getInquiryById,
  listInquiries,
  updateInquiryNotes,
  updateInquiryReadStatus,
  updateInquiryStatus,
};
