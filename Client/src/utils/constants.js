// Fallback public business details. The live values are loaded from
// GET /api/settings/public (managed in Admin → Settings) and these defaults
// are used until the API responds or if it is unavailable.
export const BUSINESS = {
  name: "Laptop Zone By JK",
  ownerName: "Javed Khan",
  rating: 3.8,
  tagline: "Laptops & More",
  description:
    "Laptop Zone By JK is your trusted destination for quality laptops and accessories in Lahore. Explore a wide selection of HP, Dell, Lenovo, Toshiba and other leading brands. We help customers find affordable laptops and practical technology solutions to support their work, education and everyday needs.\n\nWhether you're looking for a laptop or accessories, discover quality, value and friendly customer service at Laptop Zone By JK.",
  city: "Lahore",
  country: "Pakistan",
  phoneDisplay: "0321 4247641",
  phoneHref: "tel:03214247641",
  whatsappNumber: "923214247641", // international format, digits only
  email: "hello@laptopzone.pk",
  address: [
    "Madni Photocopy and Printing Center, 2F Shams Tower, Ghazi Road, near Naeem Surgical Hospital, PCHS, Block F, 54800",
    "Lahore, Pakistan",
  ],
  addressLine1: "Madni Photocopy and Printing Center, 2F Shams Tower, Ghazi Road",
  addressLine2: "Near Naeem Surgical Hospital, PCHS, Block F, 54800",
  hours: [
    { days: "Monday", time: "10:00 AM – 10:30 PM" },
    { days: "Tuesday", time: "10:00 AM – 10:30 PM" },
    { days: "Wednesday", time: "10:00 AM – 10:30 PM" },
    { days: "Thursday", time: "10:00 AM – 10:30 PM" },
    { days: "Friday", time: "10:00 AM – 10:30 PM" },
    { days: "Saturday", time: "10:00 AM – 10:30 PM" },
    { days: "Sunday", time: "10:00 AM – 10:30 PM" },
  ],
  mapUrl: "https://maps.app.goo.gl/owFNpconCWZ16CVZ9",
  socials: [
    { label: "Facebook", href: "https://www.facebook.com" },
    { label: "Instagram", href: "https://www.instagram.com" },
    { label: "YouTube", href: "https://www.youtube.com" },
    { label: "X (Twitter)", href: "https://x.com" },
  ],
  socialsMap: {
    facebook: "https://www.facebook.com",
    instagram: "https://www.instagram.com",
    youtube: "https://www.youtube.com",
    x: "https://x.com",
  },
  footerAbout:
    "Laptop Zone By JK — your trusted destination for quality laptops and accessories in Lahore, led by Javed Khan. HP, Dell, Lenovo, Toshiba and other leading brands.",
  footerNote:
    "Genuine products, honest prices and expert support before and after your purchase.",
  siteUrl: "",
};

export const DEFAULT_BUSINESS = BUSINESS;

/* ------------------------------------------------------ product badges */

export const PRODUCT_BADGES = [
  "New Arrival",
  "Best Seller",
  "Hot Deal",
  "Recommended",
  "Limited Stock",
];

export const BADGE_TONES = {
  "New Arrival": "blue",
  "Best Seller": "violet",
  "Hot Deal": "red",
  Recommended: "green",
  "Limited Stock": "amber",
};

export const MAX_PRODUCT_BADGES = 3;
export const MAX_PRODUCT_HIGHLIGHTS = 6;

/* ------------------------------------------------- specification groups */

export const SPEC_GROUPS = [
  {
    group: "Processor",
    fields: [{ key: "processor", label: "Processor", placeholder: "e.g. Intel Core i7-13650HX" }],
  },
  {
    group: "Memory",
    fields: [{ key: "ram", label: "Memory (RAM)", placeholder: "e.g. 16GB DDR5" }],
  },
  {
    group: "Storage",
    fields: [{ key: "storage", label: "Storage", placeholder: "e.g. 512GB NVMe SSD" }],
  },
  {
    group: "Display",
    fields: [{ key: "display", label: "Display", placeholder: "e.g. 15.6-inch Full HD 144Hz" }],
  },
  {
    group: "Graphics",
    fields: [{ key: "graphics", label: "Graphics", placeholder: "e.g. NVIDIA RTX 4060 8GB" }],
  },
  {
    group: "Operating System",
    fields: [{ key: "operatingSystem", label: "Operating System", placeholder: "e.g. Windows 11 Home" }],
  },
  {
    group: "Connectivity",
    fields: [{ key: "connectivity", label: "Connectivity", placeholder: "e.g. Wi-Fi 6E, Bluetooth 5.3, USB-C" }],
  },
  {
    group: "Battery",
    fields: [{ key: "battery", label: "Battery", placeholder: "e.g. 80Wh, up to 10 hours" }],
  },
];

export const SPEC_FIELD_KEYS = [
  "processor",
  "ram",
  "storage",
  "display",
  "graphics",
  "operatingSystem",
  "connectivity",
  "battery",
];

// Products with stock at or below this number are shown as "Only X left".
export const LOW_STOCK_THRESHOLD = 5;

export const WHATSAPP_MESSAGES = {
  general:
    "Assalam o Alaikum Laptop Zone By JK! I'd like to know more about your laptops and accessories.",
  wholesale:
    "Assalam o Alaikum Laptop Zone By JK! I'm interested in wholesale pricing for bulk laptop and accessory orders.",
  product: (product) =>
    `Assalam o Alaikum Laptop Zone By JK! I'm interested in the ${product.name} (PKR ${Number(
      product.price,
    ).toLocaleString("en-PK")}). Is it available?`,
  wholesaleProduct: (product) =>
    `Assalam o Alaikum Laptop Zone By JK! I'd like a wholesale quote for the ${product.name}. Please share bulk pricing and availability.`,
};

export const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Laptops", to: "/laptops" },
  { label: "Accessories", to: "/accessories" },
  { label: "All Products", to: "/products" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];
