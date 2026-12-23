import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AtSign,
  Building2,
  Clock,
  Globe,
  IdCard,
  Info,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { FaFacebookF, FaInstagram, FaYoutube } from "react-icons/fa6";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import FormField from "../../components/admin/FormField";
import Notice from "../../components/admin/Notice";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import Button from "../../components/common/Button";
import { PUBLIC_SETTINGS_UPDATED_EVENT } from "../../context/SiteSettingsContext";
import useAuth from "../../hooks/useAuth";
import usePageTitle from "../../hooks/usePageTitle";
import {
  fetchAdminSettings,
  updateAdminSettings,
} from "../../services/settingsService";
import { initialsOf } from "../../utils/admin";

const CARD =
  "rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-6";

const MAX_OPENING_HOURS = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SOCIAL_FIELDS = [
  {
    key: "facebook",
    label: "Facebook",
    placeholder: "https://www.facebook.com/your-page",
    icon: FaFacebookF,
  },
  {
    key: "instagram",
    label: "Instagram",
    placeholder: "https://www.instagram.com/your-store",
    icon: FaInstagram,
  },
  {
    key: "youtube",
    label: "YouTube",
    placeholder: "https://www.youtube.com/@your-channel",
    icon: FaYoutube,
  },
  {
    key: "x",
    label: "X (Twitter)",
    placeholder: "https://x.com/your-handle",
    icon: AtSign,
  },
];

const FIELD_IDS = {
  businessName: "settings-store-name",
  ownerName: "settings-owner-name",
  rating: "settings-rating",
  tagline: "settings-tagline",
  description: "settings-description",
  phone: "settings-phone",
  whatsapp: "settings-whatsapp",
  email: "settings-email",
  "address.line1": "settings-address-1",
  "address.line2": "settings-address-2",
  "address.city": "settings-city",
  "address.country": "settings-country",
  mapUrl: "settings-map-url",
  hours: "settings-hours",
  "socials.facebook": "settings-facebook",
  "socials.instagram": "settings-instagram",
  "socials.youtube": "settings-youtube",
  "socials.x": "settings-x",
  "footerInfo.about": "settings-footer-about",
  "footerInfo.note": "settings-footer-note",
  siteUrl: "settings-site-url",
};

const FOCUS_ORDER = [
  "businessName",
  "ownerName",
  "rating",
  "tagline",
  "description",
  "phone",
  "whatsapp",
  "email",
  "address.line1",
  "address.line2",
  "address.city",
  "address.country",
  "mapUrl",
  "hours",
  "socials.facebook",
  "socials.instagram",
  "socials.youtube",
  "socials.x",
  "footerInfo.about",
  "footerInfo.note",
  "siteUrl",
];

const EMPTY_FORM = {
  businessName: "",
  ownerName: "",
  rating: "",
  tagline: "",
  description: "",
  phone: "",
  whatsapp: "",
  email: "",
  address: { line1: "", line2: "", city: "", country: "" },
  mapUrl: "",
  hours: [],
  socials: { facebook: "", instagram: "", youtube: "", x: "" },
  footerInfo: { about: "", note: "" },
  siteUrl: "",
};

function toFormValues(settings) {
  if (!settings) return { ...EMPTY_FORM };
  return {
    businessName: settings.name || "",
    ownerName: settings.ownerName || "",
    rating: settings.rating || "",
    tagline: settings.tagline || "",
    description: settings.description || "",
    phone: settings.phoneDisplay || "",
    whatsapp: settings.whatsappNumber || "",
    email: settings.email || "",
    address: {
      line1: settings.addressLine1 || "",
      line2: settings.addressLine2 || "",
      city: settings.city || "",
      country: settings.country || "",
    },
    mapUrl: settings.mapUrl || "",
    hours: Array.isArray(settings.hours)
      ? settings.hours.map((slot) => ({
          days: slot.days || "",
          time: slot.time || "",
        }))
      : [],
    socials: {
      facebook: settings.socialsMap?.facebook || "",
      instagram: settings.socialsMap?.instagram || "",
      youtube: settings.socialsMap?.youtube || "",
      x: settings.socialsMap?.x || "",
    },
    footerInfo: {
      about: settings.footerAbout || "",
      note: settings.footerNote || "",
    },
    siteUrl: settings.siteUrl || "",
  };
}

function buildPayload(form) {
  const payload = {
    businessName: form.businessName.trim(),
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    phone: form.phone.trim(),
    whatsapp: form.whatsapp.replace(/[\s+()-]/g, ""),
    email: form.email.trim().toLowerCase(),
    address: {
      line1: form.address.line1.trim(),
      line2: form.address.line2.trim(),
      city: form.address.city.trim(),
      country: form.address.country.trim(),
    },
    mapUrl: form.mapUrl.trim(),
    hours: form.hours
      .filter((slot) => slot.days.trim() || slot.time.trim())
      .map((slot) => ({ days: slot.days.trim(), time: slot.time.trim() })),
    socials: {
      facebook: form.socials.facebook.trim(),
      instagram: form.socials.instagram.trim(),
      youtube: form.socials.youtube.trim(),
      x: form.socials.x.trim(),
    },
    footerInfo: {
      about: form.footerInfo.about.trim(),
      note: form.footerInfo.note.trim(),
    },
    siteUrl: form.siteUrl.trim().replace(/\/+$/, ""),
  };

  // Owner name and rating are optional; empty rating keeps the existing value
  // so saving unrelated fields never wipes the business-provided rating.
  payload.ownerName = form.ownerName.trim();
  const rating = String(form.rating || "").trim();
  if (rating !== "") {
    payload.rating = Number(rating);
  }

  return payload;
}

function isValidPhone(value) {
  const trimmed = String(value || "").trim();
  if (trimmed.length < 7 || trimmed.length > 20) return false;
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return false;
  const digits = (trimmed.match(/\d/g) || []).length;
  return digits >= 7 && digits <= 15;
}

function isValidHttpUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed || trimmed.length > 500 || /\s/.test(trimmed)) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function validateForm(form) {
  const errors = {};
  const businessName = form.businessName.trim();
  if (!businessName) {
    errors.businessName = "Business name is required.";
  } else if (businessName.length < 2) {
    errors.businessName = "Business name must be at least 2 characters.";
  } else if (businessName.length > 120) {
    errors.businessName = "Business name must be 120 characters or fewer.";
  }

  if (form.ownerName.trim().length > 120) {
    errors.ownerName = "Owner name must be 120 characters or fewer.";
  }

  const rating = String(form.rating || "").trim();
  if (rating !== "") {
    const parsed = Number(rating);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 5) {
      errors.rating = "Rating must be a number between 0 and 5.";
    }
  }

  if (form.tagline.trim().length > 120) {
    errors.tagline = "Tagline must be 120 characters or fewer.";
  }
  if (form.description.trim().length > 600) {
    errors.description = "Description must be 600 characters or fewer.";
  }

  const phone = form.phone.trim();
  if (!phone) {
    errors.phone = "Contact phone is required.";
  } else if (!isValidPhone(phone)) {
    errors.phone =
      "Enter a valid phone number with 7–15 digits, e.g. +92 300 0000000.";
  }

  const whatsapp = form.whatsapp.replace(/[\s+()-]/g, "");
  if (!whatsapp) {
    errors.whatsapp = "WhatsApp number is required.";
  } else if (!/^\d{10,15}$/.test(whatsapp)) {
    errors.whatsapp =
      "WhatsApp number must contain 10–15 digits, e.g. 923000000000.";
  }

  const email = form.email.trim();
  if (!email) {
    errors.email = "Email address is required.";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!form.address.line1.trim()) {
    errors["address.line1"] = "Street address is required.";
  } else if (form.address.line1.trim().length > 160) {
    errors["address.line1"] =
      "Address line 1 must be 160 characters or fewer.";
  }
  if (form.address.line2.trim().length > 160) {
    errors["address.line2"] =
      "Address line 2 must be 160 characters or fewer.";
  }
  if (!form.address.city.trim()) {
    errors["address.city"] = "City is required.";
  } else if (form.address.city.trim().length > 80) {
    errors["address.city"] = "City must be 80 characters or fewer.";
  }
  if (form.address.country.trim().length > 80) {
    errors["address.country"] = "Country must be 80 characters or fewer.";
  }

  const mapUrl = form.mapUrl.trim();
  if (mapUrl && !isValidHttpUrl(mapUrl)) {
    errors.mapUrl = "Map URL must be a valid http(s) URL.";
  }

  if (form.hours.length > MAX_OPENING_HOURS) {
    errors.hours = `At most ${MAX_OPENING_HOURS} opening hour rows are allowed.`;
  }
  form.hours.forEach((slot, index) => {
    const days = slot.days.trim();
    const time = slot.time.trim();
    if (!days && !time) return;
    if (!days) {
      errors[`hours.${index}.days`] = "Enter the days for this row.";
    } else if (days.length > 60) {
      errors[`hours.${index}.days`] = "Keep days under 60 characters.";
    }
    if (!time) {
      errors[`hours.${index}.time`] = "Enter the hours for this row.";
    } else if (time.length > 80) {
      errors[`hours.${index}.time`] = "Keep hours under 80 characters.";
    }
  });

  SOCIAL_FIELDS.forEach(({ key, label }) => {
    const value = form.socials[key].trim();
    if (value && !isValidHttpUrl(value)) {
      errors[`socials.${key}`] =
        `Enter a valid ${label} URL starting with https://`;
    }
  });

  if (form.footerInfo.about.trim().length > 400) {
    errors["footerInfo.about"] =
      "Footer about text must be 400 characters or fewer.";
  }
  if (form.footerInfo.note.trim().length > 300) {
    errors["footerInfo.note"] = "Footer note must be 300 characters or fewer.";
  }

  const siteUrl = form.siteUrl.trim().replace(/\/+$/, "");
  if (siteUrl && (!isValidHttpUrl(siteUrl) || siteUrl.length > 300)) {
    errors.siteUrl = "Site URL must be a valid http(s) URL (max 300 characters).";
  }

  return errors;
}

function mapServerErrors(messages) {
  const fieldErrors = {};
  const general = [];
  messages.forEach((message) => {
    let field = null;
    let match;
    if (/^Business name/i.test(message)) field = "businessName";
    else if (/^Owner name/i.test(message)) field = "ownerName";
    else if (/^Rating/i.test(message)) field = "rating";
    else if (/^Tagline/i.test(message)) field = "tagline";
    else if (/^Description/i.test(message)) field = "description";
    else if (/contact phone|valid contact phone/i.test(message)) field = "phone";
    else if (/^WhatsApp/i.test(message)) field = "whatsapp";
    else if (/^Email|valid email/i.test(message)) field = "email";
    else if (/^Address line 1/i.test(message)) field = "address.line1";
    else if (/^Address line 2/i.test(message)) field = "address.line2";
    else if (/^City/i.test(message)) field = "address.city";
    else if (/^Country/i.test(message)) field = "address.country";
    else if (/^Map URL/i.test(message)) field = "mapUrl";
    else if ((match = /^Opening hours row (\d+) days/i.exec(message))) {
      field = `hours.${Number(match[1]) - 1}.days`;
    } else if ((match = /^Opening hours row (\d+) (?:requires days|hours)/i.exec(message))) {
      field = `hours.${Number(match[1]) - 1}.days`;
    } else if ((match = /^Opening hours row (\d+) time/i.exec(message))) {
      field = `hours.${Number(match[1]) - 1}.time`;
    } else if ((match = /^Social link for (\w+)/i.exec(message))) {
      field = `socials.${match[1].toLowerCase()}`;
    } else if (/^Footer about/i.test(message)) field = "footerInfo.about";
    else if (/^Footer note/i.test(message)) field = "footerInfo.note";
    else if (/^Site URL/i.test(message)) field = "siteUrl";
    else if (/^Opening hours/i.test(message)) field = "hours";

    if (field) {
      fieldErrors[field] = fieldErrors[field]
        ? `${fieldErrors[field]} ${message}`
        : message;
    } else {
      general.push(message);
    }
  });
  return { fieldErrors, general };
}

function fieldElementId(key) {
  if (FIELD_IDS[key]) return FIELD_IDS[key];
  const hourMatch = /^hours\.(\d+)\.(days|time)$/.exec(key);
  if (hourMatch) return `settings-hours-${hourMatch[1]}-${hourMatch[2]}`;
  return null;
}

/**
 * Admin business settings backed by the singleton BusinessSettings document.
 * Saving publishes the new details to the public storefront (header, footer,
 * contact page, WhatsApp links and SEO sitemap origin).
 */
export default function AdminSettings() {
  usePageTitle("Admin · Settings");
  const { admin } = useAuth();

  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const [tick, setTick] = useState(0);

  const [saved, setSaved] = useState(EMPTY_FORM);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [serverMessages, setServerMessages] = useState([]);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async (requestId) => {
    setStatus("loading");
    setLoadError(null);
    try {
      const settings = await fetchAdminSettings();
      if (requestId !== requestRef.current) return;
      const next = toFormValues(settings);
      setSaved(next);
      setForm(next);
      setErrors({});
      setServerMessages([]);
      setStatus("ready");
    } catch (error) {
      if (requestId !== requestRef.current) return;
      setLoadError(error);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    const requestId = ++requestRef.current;
    load(requestId);
    return () => {
      requestRef.current += 1;
    };
  }, [load, tick]);

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(saved),
    [form, saved],
  );

  function clearFeedback() {
    if (notice) setNotice(null);
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
    clearFeedback();
  }

  function setNested(group, key, value) {
    const path = `${group}.${key}`;
    setForm((current) => ({
      ...current,
      [group]: { ...current[group], [key]: value },
    }));
    if (errors[path]) setErrors((current) => ({ ...current, [path]: undefined }));
    clearFeedback();
  }

  function updateHour(index, key, value) {
    const path = `hours.${index}.${key}`;
    setForm((current) => ({
      ...current,
      hours: current.hours.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, [key]: value } : slot,
      ),
    }));
    if (errors[path] || errors.hours) {
      setErrors((current) => ({
        ...current,
        [path]: undefined,
        hours: undefined,
      }));
    }
    clearFeedback();
  }

  function addHourRow() {
    setForm((current) => {
      if (current.hours.length >= MAX_OPENING_HOURS) return current;
      return {
        ...current,
        hours: [...current.hours, { days: "", time: "" }],
      };
    });
    clearFeedback();
  }

  function removeHourRow(index) {
    setForm((current) => ({
      ...current,
      hours: current.hours.filter((_, slotIndex) => slotIndex !== index),
    }));
    setErrors((current) => {
      const next = { ...current };
      Object.keys(next).forEach((key) => {
        if (key === "hours" || key.startsWith("hours.")) delete next[key];
      });
      return next;
    });
    clearFeedback();
  }

  function focusFirstError(nextErrors) {
    const order = [
      ...FOCUS_ORDER,
      ...Object.keys(nextErrors)
        .filter((key) => !FOCUS_ORDER.includes(key))
        .sort(),
    ];
    const firstKey = order.find((key) => nextErrors[key]);
    if (!firstKey) return;
    const id = fieldElementId(firstKey);
    const element = id ? document.getElementById(id) : null;
    if (!element) return;
    if (typeof element.focus === "function") {
      element.focus({ preventScroll: true });
    }
    element.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setNotice(null);
    setServerMessages([]);
    const next = validateForm(form);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      focusFirstError(next);
      return;
    }

    const payload = buildPayload(form);
    setSaving(true);
    try {
      const updated = await updateAdminSettings(payload);
      const nextSaved = toFormValues(updated);
      setSaved(nextSaved);
      setForm(nextSaved);
      setErrors({});
      setNotice({
        tone: "success",
        message:
          "Business settings saved and published to the live storefront.",
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(PUBLIC_SETTINGS_UPDATED_EVENT));
      }
    } catch (error) {
      const messages =
        Array.isArray(error?.errors) && error.errors.length > 0
          ? error.errors
          : [
              error?.message ||
                "The settings could not be saved. Please try again.",
            ];
      const { fieldErrors } = mapServerErrors(messages);
      setServerMessages(messages);
      setErrors((current) => ({ ...current, ...fieldErrors }));
      focusFirstError(fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setForm(saved);
    setErrors({});
    setServerMessages([]);
    setNotice(null);
  }

  const inputClass = (path, extra = "") =>
    `field text-[13px] ${extra} ${
      errors[path]
        ? "border-danger focus:border-danger focus:shadow-[0_0_0_4px_rgba(239,68,68,0.1)]"
        : ""
    }`;

  const displayName = admin?.name || "Administrator";
  const displayEmail = admin?.email || "—";
  const displayRole = admin?.role || "admin";

  if (status === "loading") {
    return (
      <>
        <AdminPageHeader
          eyebrow="System"
          title="Settings"
          description="Manage the business details shown across the public website: contact info, address, opening hours, social links and footer copy."
        />
        <AdminLoadingBlock label="Loading business settings" rows={6} />
      </>
    );
  }

  if (status === "error") {
    return (
      <>
        <AdminPageHeader
          eyebrow="System"
          title="Settings"
          description="Manage the business details shown across the public website: contact info, address, opening hours, social links and footer copy."
        />
        <AdminErrorPanel
          title="Couldn't load business settings"
          message={loadError?.message}
          isServerUnavailable={Boolean(loadError?.isServerUnavailable)}
          onRetry={() => setTick((value) => value + 1)}
        />
      </>
    );
  }

  const errorCount = Object.values(errors).filter(Boolean).length;
  const addressPreview =
    [
      form.address.line1,
      form.address.line2,
      form.address.city,
      form.address.country,
    ]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(", ") || "Add an address to see the preview.";

  return (
    <>
      <AdminPageHeader
        eyebrow="System"
        title="Settings"
        description="Manage the business details shown across the public website — header, footer, contact page, WhatsApp links and footer copy. Changes go live as soon as you save."
      />

      <Notice tone="info" className="mb-4">
        <span className="font-bold">Public business profile.</span> These
        details are stored in the database and published to the customer
        website. Your admin account details are separate and never included in
        public responses.
      </Notice>

      {notice && (
        <Notice
          tone={notice.tone}
          onDismiss={() => setNotice(null)}
          className="mb-4"
        >
          {notice.message}
        </Notice>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {(errorCount > 0 || serverMessages.length > 0) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] font-semibold text-rose-800"
          >
            <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              {errorCount > 0 && (
                <p>
                  Please fix {errorCount} field{errorCount === 1 ? "" : "s"}{" "}
                  highlighted below before saving.
                </p>
              )}
              {serverMessages.length > 0 && (
                <ul
                  className={`space-y-0.5 ${errorCount > 0 ? "mt-1" : ""} font-medium`}
                >
                  {serverMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* ------------------------------------------------- left column */}
          <div className="min-w-0 space-y-5">
            <section className={CARD} aria-labelledby="settings-store">
              <div className="mb-5 flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-light text-brand">
                  <Building2 className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-store"
                    className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                  >
                    Store Details
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-ink-500">
                    Name, contact details and shop address used across the
                    website.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Business name"
                  htmlFor="settings-store-name"
                  required
                  error={errors.businessName}
                >
                  <input
                    id="settings-store-name"
                    type="text"
                    value={form.businessName}
                    onChange={(event) =>
                      setField("businessName", event.target.value)
                    }
                    placeholder="Laptop Zone By JK"
                    maxLength={120}
                    aria-invalid={Boolean(errors.businessName)}
                    aria-describedby={
                      errors.businessName ? "settings-store-name-error" : undefined
                    }
                    className={inputClass("businessName")}
                  />
                </FormField>

                <FormField
                  label="Owner name"
                  htmlFor="settings-owner-name"
                  optional
                  error={errors.ownerName}
                  hint="Shown in the footer, about page and contact page."
                >
                  <input
                    id="settings-owner-name"
                    type="text"
                    value={form.ownerName}
                    onChange={(event) =>
                      setField("ownerName", event.target.value)
                    }
                    placeholder="Javed Khan"
                    maxLength={120}
                    aria-invalid={Boolean(errors.ownerName)}
                    aria-describedby={
                      errors.ownerName ? "settings-owner-name-error" : undefined
                    }
                    className={inputClass("ownerName")}
                  />
                </FormField>

                <FormField
                  label="Business rating"
                  htmlFor="settings-rating"
                  optional
                  error={errors.rating}
                  hint="0–5, e.g. 3.8. Displayed with the customer reviews as a business-provided rating."
                >
                  <input
                    id="settings-rating"
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    value={form.rating}
                    onChange={(event) =>
                      setField("rating", event.target.value)
                    }
                    placeholder="3.8"
                    aria-invalid={Boolean(errors.rating)}
                    aria-describedby={
                      errors.rating ? "settings-rating-error" : undefined
                    }
                    className={inputClass("rating")}
                  />
                </FormField>

                <FormField
                  label="Tagline"
                  htmlFor="settings-tagline"
                  optional
                  error={errors.tagline}
                  hint={`${form.tagline.trim().length}/120`}
                >
                  <input
                    id="settings-tagline"
                    type="text"
                    value={form.tagline}
                    onChange={(event) => setField("tagline", event.target.value)}
                    placeholder="Laptops & More"
                    maxLength={120}
                    aria-invalid={Boolean(errors.tagline)}
                    aria-describedby={
                      errors.tagline ? "settings-tagline-error" : undefined
                    }
                    className={inputClass("tagline")}
                  />
                </FormField>

                <FormField
                  label="Business description"
                  htmlFor="settings-description"
                  optional
                  error={errors.description}
                  hint={`Short summary for the About page and search engines (${form.description.trim().length}/600).`}
                  className="sm:col-span-2"
                >
                  <textarea
                    id="settings-description"
                    rows={3}
                    value={form.description}
                    onChange={(event) =>
                      setField("description", event.target.value)
                    }
                    placeholder="New, used and refurbished laptops, accessories and wholesale supply in Lahore."
                    maxLength={600}
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={
                      errors.description ? "settings-description-error" : undefined
                    }
                    className={inputClass(
                      "description",
                      "min-h-[80px] resize-y leading-relaxed",
                    )}
                  />
                </FormField>

                <FormField
                  label="Contact phone"
                  htmlFor="settings-phone"
                  required
                  error={errors.phone}
                >
                  <input
                    id="settings-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(event) => setField("phone", event.target.value)}
                    placeholder="+92 300 0000000"
                    maxLength={20}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={
                      errors.phone ? "settings-phone-error" : undefined
                    }
                    className={inputClass("phone")}
                  />
                </FormField>

                <FormField
                  label="WhatsApp number"
                  htmlFor="settings-whatsapp"
                  required
                  error={errors.whatsapp}
                  hint="International format, digits only (no + or spaces)."
                >
                  <input
                    id="settings-whatsapp"
                    type="tel"
                    inputMode="numeric"
                    value={form.whatsapp}
                    onChange={(event) =>
                      setField("whatsapp", event.target.value)
                    }
                    placeholder="923000000000"
                    aria-invalid={Boolean(errors.whatsapp)}
                    aria-describedby={
                      errors.whatsapp ? "settings-whatsapp-error" : undefined
                    }
                    className={inputClass("whatsapp")}
                  />
                </FormField>

                <FormField
                  label="Email address"
                  htmlFor="settings-email"
                  required
                  error={errors.email}
                  className="sm:col-span-2"
                >
                  <input
                    id="settings-email"
                    type="email"
                    value={form.email}
                    onChange={(event) => setField("email", event.target.value)}
                    placeholder="hello@laptopzone.pk"
                    maxLength={254}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={
                      errors.email ? "settings-email-error" : undefined
                    }
                    className={inputClass("email")}
                  />
                </FormField>

                <FormField
                  label="Street address"
                  htmlFor="settings-address-1"
                  required
                  error={errors["address.line1"]}
                  className="sm:col-span-2"
                >
                  <input
                    id="settings-address-1"
                    type="text"
                    value={form.address.line1}
                    onChange={(event) =>
                      setNested("address", "line1", event.target.value)
                    }
                    placeholder="Shop 24, Hall Road"
                    maxLength={160}
                    aria-invalid={Boolean(errors["address.line1"])}
                    aria-describedby={
                      errors["address.line1"]
                        ? "settings-address-1-error"
                        : undefined
                    }
                    className={inputClass("address.line1")}
                  />
                </FormField>

                <FormField
                  label="Address line 2"
                  htmlFor="settings-address-2"
                  optional
                  error={errors["address.line2"]}
                >
                  <input
                    id="settings-address-2"
                    type="text"
                    value={form.address.line2}
                    onChange={(event) =>
                      setNested("address", "line2", event.target.value)
                    }
                    placeholder="Area or landmark"
                    maxLength={160}
                    aria-invalid={Boolean(errors["address.line2"])}
                    aria-describedby={
                      errors["address.line2"]
                        ? "settings-address-2-error"
                        : undefined
                    }
                    className={inputClass("address.line2")}
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    label="City"
                    htmlFor="settings-city"
                    required
                    error={errors["address.city"]}
                  >
                    <input
                      id="settings-city"
                      type="text"
                      value={form.address.city}
                      onChange={(event) =>
                        setNested("address", "city", event.target.value)
                      }
                      placeholder="Lahore"
                      maxLength={80}
                      aria-invalid={Boolean(errors["address.city"])}
                      aria-describedby={
                        errors["address.city"] ? "settings-city-error" : undefined
                      }
                      className={inputClass("address.city")}
                    />
                  </FormField>
                  <FormField
                    label="Country"
                    htmlFor="settings-country"
                    error={errors["address.country"]}
                  >
                    <input
                      id="settings-country"
                      type="text"
                      value={form.address.country}
                      onChange={(event) =>
                        setNested("address", "country", event.target.value)
                      }
                      placeholder="Pakistan"
                      maxLength={80}
                      aria-invalid={Boolean(errors["address.country"])}
                      aria-describedby={
                        errors["address.country"]
                          ? "settings-country-error"
                          : undefined
                      }
                      className={inputClass("address.country")}
                    />
                  </FormField>
                </div>

                <FormField
                  label="Google Maps link"
                  htmlFor="settings-map-url"
                  optional
                  error={errors.mapUrl}
                  hint="Optional https:// link opened by the Contact page's Get Directions button."
                  className="sm:col-span-2"
                >
                  <input
                    id="settings-map-url"
                    type="url"
                    value={form.mapUrl}
                    onChange={(event) => setField("mapUrl", event.target.value)}
                    placeholder="https://www.google.com/maps/search/?api=1&query=Hall+Road+Lahore"
                    maxLength={500}
                    aria-invalid={Boolean(errors.mapUrl)}
                    aria-describedby={
                      errors.mapUrl ? "settings-map-url-error" : undefined
                    }
                    className={inputClass("mapUrl")}
                  />
                </FormField>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-surface/60 px-3.5 py-3">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <p className="text-[11.5px] leading-relaxed text-ink-600">
                  <span className="font-bold text-ink">Address preview: </span>
                  {addressPreview}
                </p>
              </div>
            </section>

            <section className={CARD} aria-labelledby="settings-hours">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Clock className="size-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <h2
                      id="settings-hours"
                      className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                    >
                      Opening Hours
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-ink-500">
                      Shown in the footer, contact page and announcement bar.
                      Leave the list empty to use the default hours.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addHourRow}
                  disabled={form.hours.length >= MAX_OPENING_HOURS}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-brand/25 bg-brand-light px-3 text-[11.5px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add row
                </button>
              </div>

              {errors.hours && (
                <p role="alert" className="mb-3 text-[11px] font-medium text-danger">
                  {errors.hours}
                </p>
              )}

              {form.hours.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-surface/50 px-3.5 py-4 text-[12px] text-ink-500">
                  No custom opening hours yet. Add rows such as
                  &ldquo;Mon – Sat&rdquo; and &ldquo;10:00 AM – 9:00 PM&rdquo;.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {form.hours.map((slot, index) => (
                    <li
                      key={index}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-surface/50 p-2.5 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto]"
                    >
                      <div>
                        <input
                          id={`settings-hours-${index}-days`}
                          type="text"
                          value={slot.days}
                          onChange={(event) =>
                            updateHour(index, "days", event.target.value)
                          }
                          placeholder="Days (e.g. Mon – Sat)"
                          maxLength={60}
                          aria-label={`Opening hours row ${index + 1} days`}
                          aria-invalid={Boolean(errors[`hours.${index}.days`])}
                          className={`field h-9 text-[12px] ${
                            errors[`hours.${index}.days`] ? "border-danger" : ""
                          }`}
                        />
                        {errors[`hours.${index}.days`] && (
                          <p className="mt-1 text-[10.5px] font-medium text-danger">
                            {errors[`hours.${index}.days`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          id={`settings-hours-${index}-time`}
                          type="text"
                          value={slot.time}
                          onChange={(event) =>
                            updateHour(index, "time", event.target.value)
                          }
                          placeholder="Hours (e.g. 10:00 AM – 9:00 PM)"
                          maxLength={80}
                          aria-label={`Opening hours row ${index + 1} time`}
                          aria-invalid={Boolean(errors[`hours.${index}.time`])}
                          className={`field h-9 text-[12px] ${
                            errors[`hours.${index}.time`] ? "border-danger" : ""
                          }`}
                        />
                        {errors[`hours.${index}.time`] && (
                          <p className="mt-1 text-[10.5px] font-medium text-danger">
                            {errors[`hours.${index}.time`]}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeHourRow(index)}
                        aria-label={`Remove opening hours row ${index + 1}`}
                        className="grid size-9 place-items-center justify-self-end rounded-lg border border-line bg-white text-ink-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[10.5px] text-ink-400">
                {form.hours.length}/{MAX_OPENING_HOURS} rows
              </p>
            </section>

            <section className={CARD} aria-labelledby="settings-socials">
              <div className="mb-5 flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet/10 text-violet-dark">
                  <Share2 className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-socials"
                    className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                  >
                    Social Media Links
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-ink-500">
                    Shown as icons in the footer. Leave a field empty to hide
                    that network.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {SOCIAL_FIELDS.map((social) => {
                  const Icon = social.icon;
                  const path = `socials.${social.key}`;
                  return (
                    <FormField
                      key={social.key}
                      label={social.label}
                      htmlFor={FIELD_IDS[path]}
                      optional
                      error={errors[path]}
                    >
                      <div className="relative">
                        <Icon
                          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"
                          aria-hidden="true"
                        />
                        <input
                          id={FIELD_IDS[path]}
                          type="url"
                          value={form.socials[social.key]}
                          onChange={(event) =>
                            setNested("socials", social.key, event.target.value)
                          }
                          placeholder={social.placeholder}
                          maxLength={500}
                          aria-invalid={Boolean(errors[path])}
                          aria-describedby={
                            errors[path] ? `${FIELD_IDS[path]}-error` : undefined
                          }
                          className={inputClass(path, "pl-10")}
                        />
                      </div>
                    </FormField>
                  );
                })}
              </div>
            </section>

            <section className={CARD} aria-labelledby="settings-footer">
              <div className="mb-5 flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <Globe className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-footer"
                    className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                  >
                    Footer &amp; Website URL
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-ink-500">
                    Footer copy and the public origin used for canonical links,
                    sitemap.xml and robots.txt.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <FormField
                  label="Footer about text"
                  htmlFor="settings-footer-about"
                  optional
                  error={errors["footerInfo.about"]}
                  hint={`Short paragraph in the footer (${form.footerInfo.about.trim().length}/400).`}
                >
                  <textarea
                    id="settings-footer-about"
                    rows={3}
                    value={form.footerInfo.about}
                    onChange={(event) =>
                      setNested("footerInfo", "about", event.target.value)
                    }
                    maxLength={400}
                    aria-invalid={Boolean(errors["footerInfo.about"])}
                    aria-describedby={
                      errors["footerInfo.about"]
                        ? "settings-footer-about-error"
                        : undefined
                    }
                    className={inputClass(
                      "footerInfo.about",
                      "min-h-[76px] resize-y leading-relaxed",
                    )}
                  />
                </FormField>

                <FormField
                  label="Footer note"
                  htmlFor="settings-footer-note"
                  optional
                  error={errors["footerInfo.note"]}
                  hint={`Small trust note below the footer about text (${form.footerInfo.note.trim().length}/300).`}
                >
                  <textarea
                    id="settings-footer-note"
                    rows={2}
                    value={form.footerInfo.note}
                    onChange={(event) =>
                      setNested("footerInfo", "note", event.target.value)
                    }
                    maxLength={300}
                    aria-invalid={Boolean(errors["footerInfo.note"])}
                    aria-describedby={
                      errors["footerInfo.note"]
                        ? "settings-footer-note-error"
                        : undefined
                    }
                    className={inputClass(
                      "footerInfo.note",
                      "min-h-[64px] resize-y leading-relaxed",
                    )}
                  />
                </FormField>

                <FormField
                  label="Public website URL"
                  htmlFor="settings-site-url"
                  optional
                  error={errors.siteUrl}
                  hint="e.g. https://laptopzone.pk — used for sitemap.xml, robots.txt and canonical/OG URLs. Leave empty to use the configured client URL."
                >
                  <input
                    id="settings-site-url"
                    type="url"
                    value={form.siteUrl}
                    onChange={(event) => setField("siteUrl", event.target.value)}
                    placeholder="https://laptopzone.pk"
                    maxLength={300}
                    aria-invalid={Boolean(errors.siteUrl)}
                    aria-describedby={
                      errors.siteUrl ? "settings-site-url-error" : undefined
                    }
                    className={inputClass("siteUrl")}
                  />
                </FormField>
              </div>
            </section>
          </div>

          {/* ------------------------------------------------ right column */}
          <div className="min-w-0 space-y-5">
            <section className={CARD} aria-labelledby="settings-profile">
              <div className="mb-5 flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <UserRound className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-profile"
                    className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                  >
                    Admin Profile
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-ink-500">
                    Live details from your signed-in admin account. Never
                    published publicly.
                  </p>
                </div>
              </div>

              <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand to-violet text-[13px] font-extrabold text-white">
                  {initialsOf(displayName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-bold text-ink">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] capitalize text-ink-500">
                    {displayRole}
                  </p>
                </div>
              </div>

              <dl className="space-y-3 text-[12px]">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                    <UserRound className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                      Full name
                    </dt>
                    <dd className="mt-0.5 break-words font-semibold text-ink">
                      {displayName}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                    <Mail className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                      Email
                    </dt>
                    <dd className="mt-0.5 break-all font-semibold text-ink">
                      {displayEmail}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                      Role
                    </dt>
                    <dd className="mt-0.5 font-semibold capitalize text-ink">
                      {displayRole}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                    <IdCard className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                      Admin ID
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px] font-semibold text-ink-600">
                      {admin?.id || "—"}
                    </dd>
                  </div>
                </div>
              </dl>

              <p className="mt-4 border-t border-line pt-4 text-[11px] leading-relaxed text-ink-500">
                Admin accounts are managed separately from business settings.
              </p>
            </section>

            <section className={CARD} aria-labelledby="settings-save">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2
                  id="settings-save"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Publish Settings
                </h2>
                {dirty ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-amber-700 ring-1 ring-amber-600/20">
                    <span
                      className="size-1.5 rounded-full bg-amber-500"
                      aria-hidden="true"
                    />
                    Unsaved changes
                  </span>
                ) : (
                  <span className="text-[10.5px] font-bold uppercase tracking-wide text-ink-400">
                    Saved
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                <Button
                  type="submit"
                  variant="blue"
                  shape="rounded"
                  size="md"
                  className="w-full"
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Save className="size-4" aria-hidden="true" />
                  )}
                  {saving ? "Saving…" : "Save Settings"}
                </Button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={!dirty || saving}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-white text-[12.5px] font-bold text-ink-700 transition-colors hover:border-ink/25 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Reset Changes
                </button>
              </div>

              <ul className="mt-4 space-y-2 border-t border-line pt-4 text-[11px] leading-relaxed text-ink-500">
                <li className="flex items-start gap-2">
                  <Phone
                    className="mt-0.5 size-3 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  Phone, WhatsApp, address, hours and social links update the
                  header, footer, contact page and WhatsApp buttons.
                </li>
                <li className="flex items-start gap-2">
                  <Globe
                    className="mt-0.5 size-3 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  Footer about text, footer note and the public website URL are
                  published immediately.
                </li>
                <li className="flex items-start gap-2">
                  <Info
                    className="mt-0.5 size-3 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  Stored as a single business-settings document in MongoDB.
                </li>
              </ul>
            </section>
          </div>
        </div>
      </form>
    </>
  );
}
