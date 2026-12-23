// Bundled local images that admins can pick from without uploading anything.
// Every path points at a file already shipped in Client/public/images. Admins
// can also paste any http(s) image URL in the pickers.

export const localImageLibrary = [
  // Laptops
  { id: "img-macbook-air", label: "MacBook Air M3", src: "/images/products/macbook-air-m3.jpg", kind: "product" },
  { id: "img-asus-tuf", label: "ASUS TUF Gaming F15", src: "/images/products/asus-tuf-gaming-f15.jpg", kind: "product" },
  { id: "img-dell-inspiron", label: "Dell Inspiron 16", src: "/images/products/dell-inspiron-16.jpg", kind: "product" },
  { id: "img-hp-victus", label: "HP Victus 15", src: "/images/products/hp-victus-15.jpg", kind: "product" },
  { id: "img-ideapad", label: "Lenovo IdeaPad Slim 5", src: "/images/products/lenovo-ideapad-slim-5.jpg", kind: "product" },
  { id: "img-elitebook", label: "HP EliteBook 840 G8", src: "/images/products/hp-elitebook-840-g8.jpg", kind: "product" },
  { id: "img-latitude", label: "Dell Latitude 5420", src: "/images/products/dell-latitude-5420.jpg", kind: "product" },
  { id: "img-thinkpad", label: "Lenovo ThinkPad T14", src: "/images/products/lenovo-thinkpad-t14-gen-2.jpg", kind: "product" },
  { id: "img-acer-aspire", label: "Acer Aspire 5", src: "/images/products/acer-aspire-5.jpg", kind: "product" },
  { id: "img-msi-katana", label: "MSI Katana 15", src: "/images/products/msi-katana-15.jpg", kind: "product" },
  { id: "img-hp-pavilion", label: "HP Pavilion 14", src: "/images/products/hp-pavilion-14.jpg", kind: "product" },
  { id: "img-dell-xps", label: "Dell XPS 15", src: "/images/products/dell-xps-15.jpg", kind: "product" },

  // Accessories
  { id: "img-backpack", label: "Anti-Theft Backpack", src: "/images/products/backpack-anti-theft.jpg", kind: "product" },
  { id: "img-daypack", label: "Urban Laptop Daypack", src: "/images/products/laptop-daypack.jpg", kind: "product" },
  { id: "img-mouse", label: "Silent Wireless Mouse", src: "/images/products/wireless-mouse.jpg", kind: "product" },
  { id: "img-gaming-mouse", label: "RGB Gaming Mouse", src: "/images/products/gaming-mouse.jpg", kind: "product" },
  { id: "img-mech-keyboard", label: "RGB Mechanical Keyboard", src: "/images/products/rgb-mechanical-keyboard.jpg", kind: "product" },
  { id: "img-compact-keyboard", label: "Wireless Compact Keyboard", src: "/images/products/compact-keyboard.jpg", kind: "product" },
  { id: "img-headphones", label: "Over-Ear Headphones", src: "/images/products/wireless-headphones.jpg", kind: "product" },
  { id: "img-charger", label: "65W USB-C Charger", src: "/images/products/usb-c-charger.jpg", kind: "product" },

  // Category banners
  { id: "img-cat-business", label: "Business category", src: "/images/categories/business.jpg", kind: "category" },
  { id: "img-cat-student", label: "Student category", src: "/images/categories/student.jpg", kind: "category" },
  { id: "img-cat-gaming", label: "Gaming category", src: "/images/categories/gaming.jpg", kind: "category" },
  { id: "img-cat-creator", label: "Creator category", src: "/images/categories/creator.jpg", kind: "category" },
  { id: "img-cat-thin-light", label: "Thin & Light category", src: "/images/categories/thin-light.jpg", kind: "category" },
  { id: "img-cat-budget", label: "Budget category", src: "/images/categories/budget.jpg", kind: "category" },
];

/** True when a string is an http(s) URL or a root-relative local path. */
export function isAllowedImageSource(value = "") {
  const url = String(value).trim();
  if (!url) return false;
  return /^https?:\/\/\S+$/i.test(url) || /^\/\S*$/.test(url);
}
