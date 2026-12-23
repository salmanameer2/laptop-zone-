import { useEffect } from "react";
import { useSiteSettings } from "../context/SiteSettingsContext";

function upsertMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!content) {
    if (element && element.dataset.lzManaged === "true") element.remove();
    return;
  }
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    element.dataset.lzManaged = "true";
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function upsertCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link && link.dataset.lzManaged === "true") link.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    link.dataset.lzManaged = "true";
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

function absoluteUrl(value, origin) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return `${origin}${value}`;
  return "";
}

/**
 * Per-page SEO metadata: title, description, canonical URL, Open Graph,
 * Twitter card, robots and optional accurate JSON-LD structured data.
 * Runs client-side without changing the SPA architecture.
 */
export default function usePageMeta({
  title = "",
  description = "",
  path = "",
  type = "website",
  image = "",
  noindex = false,
  jsonLd = null,
} = {}) {
  const { business } = useSiteSettings();

  useEffect(() => {
    const origin =
      (business.siteUrl || "").replace(/\/+$/, "") ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const pathname =
      path || (typeof window !== "undefined" ? window.location.pathname : "/");
    const canonical = `${origin}${pathname}`;
    const siteName = business.name || "Laptop Zone";
    const city = business.city || "Lahore";
    const pageTitle = title
      ? `${title} | ${siteName} ${city}`
      : `${siteName} | New, Used & Refurbished Laptops in ${city}`;
    const metaDescription =
      (description || business.description || "").trim().slice(0, 300);
    const imageUrl = absoluteUrl(
      image || business.heroImage || "/images/hero-laptop.jpg",
      origin,
    );

    document.title = pageTitle;

    upsertMeta("name", "description", metaDescription);
    upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    upsertCanonical(canonical);

    upsertMeta("property", "og:title", pageTitle);
    upsertMeta("property", "og:description", metaDescription);
    upsertMeta("property", "og:url", canonical);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:site_name", siteName);
    upsertMeta("property", "og:image", imageUrl);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", pageTitle);
    upsertMeta("name", "twitter:description", metaDescription);
    upsertMeta("name", "twitter:image", imageUrl);

    const scriptId = "lz-page-jsonld";
    let script = document.getElementById(scriptId);
    if (jsonLd) {
      if (!script) {
        script = document.createElement("script");
        script.id = scriptId;
        script.type = "application/ld+json";
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (script) {
      script.remove();
    }

    return () => {
      const current = document.getElementById(scriptId);
      if (current) current.remove();
    };
  }, [
    business,
    title,
    description,
    path,
    type,
    image,
    noindex,
    jsonLd,
  ]);
}
