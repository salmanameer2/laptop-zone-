const Product = require("../models/Product");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");
const { toInquiry } = require("../utils/serializers");

const LOW_STOCK_FILTER = {
  $expr: {
    $and: [
      { $gt: ["$quantity", 0] },
      { $lte: ["$quantity", "$lowStockThreshold"] },
    ],
  },
};

/**
 * Real, database-derived metrics for the admin dashboard. No fabricated
 * analytics: every number is a live count from MongoDB.
 */
async function getDashboardSummary() {
  const [
    totalProducts,
    activeProducts,
    featuredProducts,
    lowStock,
    outOfStock,
    totalInquiries,
    newInquiries,
    unreadInquiries,
    wholesaleInquiries,
    recentDocuments,
  ] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ status: "Active" }),
    Product.countDocuments({ featured: true, status: "Active" }),
    Inventory.countDocuments(LOW_STOCK_FILTER),
    Inventory.countDocuments({ quantity: 0 }),
    Inquiry.countDocuments({}),
    Inquiry.countDocuments({ status: "New" }),
    Inquiry.countDocuments({ isRead: false }),
    Inquiry.countDocuments({ inquiryType: "Wholesale" }),
    Inquiry.find({})
      .populate("product", "name slug sku")
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    products: {
      total: totalProducts,
      active: activeProducts,
      featured: featuredProducts,
    },
    inventory: {
      lowStock,
      outOfStock,
    },
    inquiries: {
      total: totalInquiries,
      new: newInquiries,
      unread: unreadInquiries,
      wholesale: wholesaleInquiries,
      recent: recentDocuments.map((inquiry) =>
        toInquiry({ ...inquiry, internalNotes: "" }),
      ),
    },
  };
}

module.exports = { getDashboardSummary };
