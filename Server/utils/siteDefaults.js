/**
 * Sensible public fallbacks used when the Business Settings document has not
 * been created yet. These mirror the storefront's built-in business details so
 * the public site never renders empty.
 */

const DEFAULT_SETTINGS = Object.freeze({
  businessName: "Laptop Zone By JK",
  ownerName: "Javed Khan",
  rating: 3.8,
  tagline: "Laptops & More",
  description:
    "Laptop Zone By JK is your trusted destination for quality laptops and accessories in Lahore. Explore a wide selection of HP, Dell, Lenovo, Toshiba and other leading brands. We help customers find affordable laptops and practical technology solutions to support their work, education and everyday needs.\n\nWhether you're looking for a laptop or accessories, discover quality, value and friendly customer service at Laptop Zone By JK.",
  phone: "0321 4247641",
  whatsapp: "923214247641",
  email: "hello@laptopzone.pk",
  address: Object.freeze({
    line1: "Madni Photocopy and Printing Center, 2F Shams Tower, Ghazi Road",
    line2: "Near Naeem Surgical Hospital, PCHS, Block F, 54800",
    city: "Lahore",
    country: "Pakistan",
  }),
  mapUrl: "https://maps.app.goo.gl/owFNpconCWZ16CVZ9",
  hours: Object.freeze([
    Object.freeze({ days: "Monday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Tuesday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Wednesday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Thursday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Friday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Saturday", time: "10:00 AM – 10:30 PM" }),
    Object.freeze({ days: "Sunday", time: "10:00 AM – 10:30 PM" }),
  ]),
  socials: Object.freeze({
    facebook: "https://www.facebook.com",
    instagram: "https://www.instagram.com",
    youtube: "https://www.youtube.com",
    x: "https://x.com",
  }),
  footerInfo: Object.freeze({
    about:
      "Laptop Zone By JK — your trusted destination for quality laptops and accessories in Lahore, led by Javed Khan. HP, Dell, Lenovo, Toshiba and other leading brands.",
    note: "Genuine products, honest prices and expert support before and after your purchase.",
  }),
  siteUrl: "",
});

function cloneSettings(settings = DEFAULT_SETTINGS) {
  const source = settings || DEFAULT_SETTINGS;
  return {
    businessName: source.businessName || DEFAULT_SETTINGS.businessName,
    ownerName: source.ownerName || "",
    rating: typeof source.rating === "number" ? source.rating : 0,
    tagline: source.tagline || "",
    description: source.description || "",
    phone: source.phone || "",
    whatsapp: source.whatsapp || "",
    email: source.email || "",
    address: {
      line1: source.address?.line1 || "",
      line2: source.address?.line2 || "",
      city: source.address?.city || "",
      country: source.address?.country || "",
    },
    mapUrl: source.mapUrl || "",
    hours: Array.isArray(source.hours)
      ? source.hours.map((slot) => ({
          days: slot.days || "",
          time: slot.time || "",
        }))
      : [],
    socials: {
      facebook: source.socials?.facebook || "",
      instagram: source.socials?.instagram || "",
      youtube: source.socials?.youtube || "",
      x: source.socials?.x || "",
    },
    footerInfo: {
      about: source.footerInfo?.about || "",
      note: source.footerInfo?.note || "",
    },
    siteUrl: source.siteUrl || "",
    updatedAt: source.updatedAt || null,
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  cloneSettings,
};
