const Product = require("../models/Product");
const Category = require("../models/Category");
const BusinessSettings = require("../models/BusinessSettings");
const { config } = require("../config/env");
const { BUSINESS_SETTINGS_KEY } = require("../utils/catalogConstants");

const STATIC_PATHS = [
  "/",
  "/products",
  "/laptops",
  "/accessories",
  "/about",
  "/contact",
  "/privacy-policy",
  "/terms-of-service",
];

function isHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function resolveSiteOrigin() {
  try {
    const settings = await BusinessSettings.findOne({
      key: BUSINESS_SETTINGS_KEY,
    })
      .select("siteUrl")
      .lean();
    if (settings && isHttpUrl(settings.siteUrl)) {
      return settings.siteUrl.trim().replace(/\/+$/, "");
    }
  } catch {
    // Fall through to configured client URL.
  }
  if (Array.isArray(config.clientUrls) && config.clientUrls.length > 0) {
    return String(config.clientUrls[0]).replace(/\/+$/, "");
  }
  return "http://localhost:5173";
}

function formatLastmod(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

async function getSitemapData() {
  let products = [];
  let categories = [];
  try {
    const [productDocs, categoryDocs] = await Promise.all([
      Product.find({ status: "Active" })
        .select("slug updatedAt")
        .sort({ updatedAt: -1 })
        .lean(),
      Category.find({ status: "Active" })
        .select("slug updatedAt")
        .sort({ updatedAt: -1 })
        .lean(),
    ]);
    products = Array.isArray(productDocs) ? productDocs : [];
    categories = Array.isArray(categoryDocs) ? categoryDocs : [];
  } catch {
    // Sitemap still works with static routes if the database is unreachable.
  }
  return { products, categories };
}

async function buildSitemapXml() {
  const origin = await resolveSiteOrigin();
  const { products, categories } = await getSitemapData();

  const urls = [];
  STATIC_PATHS.forEach((path) => {
    urls.push({ loc: `${origin}${path}`, changefreq: "weekly", priority: path === "/" ? "1.0" : "0.7" });
  });

  categories.forEach((category) => {
    if (!category?.slug) return;
    urls.push({
      loc: `${origin}/products?category=${encodeURIComponent(category.slug)}`,
      lastmod: formatLastmod(category.updatedAt),
      changefreq: "weekly",
      priority: "0.6",
    });
  });

  products.forEach((product) => {
    if (!product?.slug) return;
    urls.push({
      loc: `${origin}/products/${encodeURIComponent(product.slug)}`,
      lastmod: formatLastmod(product.updatedAt),
      changefreq: "weekly",
      priority: "0.8",
    });
  });

  const body = urls
    .map((entry) => {
      const lines = [
        "  <url>",
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        entry.changefreq
          ? `    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`
          : null,
        entry.priority
          ? `    <priority>${escapeXml(entry.priority)}</priority>`
          : null,
        "  </url>",
      ].filter(Boolean);
      return lines.join("\n");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

async function buildRobotsTxt() {
  const origin = await resolveSiteOrigin();
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

module.exports = {
  buildRobotsTxt,
  buildSitemapXml,
  resolveSiteOrigin,
};
