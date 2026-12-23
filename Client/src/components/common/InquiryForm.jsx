import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";
import Button from "./Button";
import { submitInquiry } from "../../services/inquiryService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidPhone(value) {
  const trimmed = String(value || "").trim();
  if (trimmed.length < 7 || trimmed.length > 20) return false;
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return false;
  const digits = (trimmed.match(/\d/g) || []).length;
  return digits >= 7 && digits <= 15;
}

function truncate(value, max) {
  return value.length > max ? value.slice(0, max) : value;
}

function buildDefaults({ inquiryType, productName, defaultSubject }) {
  const type = String(inquiryType || "General").toLowerCase();
  const cleanProduct = String(productName || "").trim();

  let subject = defaultSubject || "";
  let message = "";

  if (type === "product") {
    if (!subject) {
      subject = truncate(
        cleanProduct ? `Inquiry about ${cleanProduct}` : "Product inquiry",
        150,
      );
    }
    if (cleanProduct) {
      message = `Assalam o Alaikum, I'm interested in the ${cleanProduct}. Please share availability and your best price.`;
    }
  } else if (type === "wholesale") {
    if (!subject) {
      subject = truncate(
        cleanProduct
          ? `Wholesale inquiry: ${cleanProduct}`
          : "Wholesale / bulk order inquiry",
        150,
      );
    }
    message = cleanProduct
      ? `Assalam o Alaikum, I'd like a wholesale quote for the ${cleanProduct}. Please share bulk pricing and availability.`
      : "Assalam o Alaikum, I'm interested in wholesale pricing for a bulk order. Please share your quote and minimum quantities.";
  }

  return {
    name: "",
    phone: "",
    email: "",
    contactPerson: "",
    businessName: "",
    whatsapp: "",
    productOfInterest: cleanProduct,
    estimatedQuantity: "",
    subject,
    message,
  };
}

const FIELD_MATCHERS = [
  { field: "name", pattern: /customer name|\bname\b/i },
  { field: "email", pattern: /e-?mail/i },
  { field: "whatsapp", pattern: /whatsapp/i },
  { field: "contactPerson", pattern: /contact person/i },
  { field: "businessName", pattern: /business name/i },
  { field: "productOfInterest", pattern: /product of interest/i },
  { field: "estimatedQuantity", pattern: /estimated quantity/i },
  { field: "phone", pattern: /phone/i },
  { field: "subject", pattern: /subject/i },
  { field: "message", pattern: /message/i },
  { field: "product", pattern: /product/i },
];

/**
 * Public inquiry form connected to POST /api/inquiries.
 * Validates locally using the same rules as the backend, prevents duplicate
 * submits and only shows the success state after the server confirms it.
 */
export default function InquiryForm({
  inquiryType = "General",
  productId = "",
  productName = "",
  defaultSubject = "",
  className = "",
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const isWholesale = inquiryType === "Wholesale";
  const ids = {
    name: `${uid}-name`,
    phone: `${uid}-phone`,
    email: `${uid}-email`,
    subject: `${uid}-subject`,
    message: `${uid}-message`,
    contactPerson: `${uid}-contact-person`,
    businessName: `${uid}-business-name`,
    whatsapp: `${uid}-whatsapp`,
    productOfInterest: `${uid}-product-of-interest`,
    estimatedQuantity: `${uid}-estimated-quantity`,
  };

  const [form, setForm] = useState(() =>
    buildDefaults({ inquiryType, productName, defaultSubject }),
  );
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sentName, setSentName] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const submittingRef = useRef(false);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: "" }));
    }
    if (submitError) setSubmitError("");
  }

  function validate() {
    const nextErrors = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const subject = form.subject.trim();
    const message = form.message.trim();

    if (!name) {
      nextErrors.name = "Please enter your full name.";
    } else if (name.length < 2) {
      nextErrors.name = "Name must be at least 2 characters.";
    } else if (name.length > 100) {
      nextErrors.name = "Name must be 100 characters or fewer.";
    }

    if (!email) {
      nextErrors.email = "Email address is required.";
    } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!phone) {
      nextErrors.phone = "Phone number is required.";
    } else if (!isValidPhone(phone)) {
      nextErrors.phone =
        "Enter a valid phone number with 7–15 digits (e.g. 0300 1234567).";
    }

    if (isWholesale) {
      const contactPerson = form.contactPerson.trim();
      const businessName = form.businessName.trim();
      const whatsapp = form.whatsapp.trim();
      const productOfInterest = form.productOfInterest.trim();
      const quantityRaw = String(form.estimatedQuantity ?? "").trim();

      if (contactPerson.length > 100) {
        nextErrors.contactPerson =
          "Contact person must be 100 characters or fewer.";
      }
      if (businessName.length > 150) {
        nextErrors.businessName =
          "Business name must be 150 characters or fewer.";
      }
      if (productOfInterest.length > 160) {
        nextErrors.productOfInterest =
          "Product of interest must be 160 characters or fewer.";
      }
      if (whatsapp && !isValidPhone(whatsapp)) {
        nextErrors.whatsapp =
          "Enter a valid WhatsApp number with 7–15 digits (e.g. 0300 1234567).";
      }
      if (quantityRaw) {
        const quantity = Number(quantityRaw);
        if (
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 1000000
        ) {
          nextErrors.estimatedQuantity =
            "Estimated quantity must be a whole number between 1 and 1,000,000.";
        }
      }
    }

    if (!subject) {
      nextErrors.subject = "Subject is required.";
    } else if (subject.length < 2) {
      nextErrors.subject = "Subject must be at least 2 characters.";
    } else if (subject.length > 150) {
      nextErrors.subject = "Subject must be 150 characters or fewer.";
    }

    if (!message) {
      nextErrors.message = "Message is required.";
    } else if (message.length < 10) {
      nextErrors.message = "Please add a few details (at least 10 characters).";
    } else if (message.length > 2000) {
      nextErrors.message = "Message must be 2000 characters or fewer.";
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError("");

    if (Object.keys(nextErrors).length > 0) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await submitInquiry({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        inquiryType,
        productId: productId || undefined,
        subject: form.subject.trim(),
        message: form.message.trim(),
        ...(isWholesale
          ? {
              contactPerson: form.contactPerson.trim(),
              businessName: form.businessName.trim(),
              whatsapp: form.whatsapp.trim(),
              productOfInterest: form.productOfInterest.trim(),
              estimatedQuantity: String(form.estimatedQuantity ?? "").trim(),
            }
          : {}),
      });

      setSentName(form.name.trim().split(/\s+/)[0]);
      setSentMessage(
        result.message || "Inquiry submitted successfully.",
      );
      setSubmitted(true);
    } catch (err) {
      const serverErrors = Array.isArray(err?.errors) ? err.errors : [];
      const mapped = {};
      const unmapped = [];

      serverErrors.forEach((message) => {
        const matcher = FIELD_MATCHERS.find(({ pattern }) =>
          pattern.test(message),
        );
        if (matcher && matcher.field !== "product") {
          mapped[matcher.field] = mapped[matcher.field]
            ? `${mapped[matcher.field]} ${message}`
            : message;
        } else {
          unmapped.push(message);
        }
      });

      if (Object.keys(mapped).length > 0) {
        setErrors((current) => ({ ...current, ...mapped }));
      }

      setSubmitError(
        unmapped.length > 0 && serverErrors.length > 0 && !err?.message
          ? unmapped.join(" ")
          : err?.message ||
              unmapped.join(" ") ||
              "Your inquiry could not be sent. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function resetForm() {
    setForm(buildDefaults({ inquiryType, productName, defaultSubject }));
    setErrors({});
    setSubmitError("");
    setSubmitted(false);
    setSentName("");
    setSentMessage("");
  }

  if (submitted) {
    return (
      <div
        className={`flex flex-col items-center rounded-2xl border border-success/20 bg-emerald-50/70 px-6 py-10 text-center ${className}`}
        role="status"
      >
        <span className="grid size-14 place-items-center rounded-full bg-white text-success shadow-soft">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-lg font-extrabold tracking-[-0.01em] text-ink">
          Inquiry sent!
        </h3>
        {sentMessage && (
          <p className="mt-1 text-[11.5px] font-semibold text-success">
            {sentMessage}
          </p>
        )}
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-600">
          Thank you, {sentName}. Our team has received your inquiry and will
          contact you shortly on WhatsApp or by phone with the details you
          need.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-5"
          onClick={resetForm}
        >
          Send another inquiry
        </Button>
      </div>
    );
  }

  const fieldClass = "field";

  function fieldError(field) {
    if (!errors[field]) return null;
    const errorId = `${ids[field]}-error`;
    return (
      <p id={errorId} className="mt-1.5 text-[11px] font-medium text-danger">
        {errors[field]}
      </p>
    );
  }

  function describedBy(field) {
    return errors[field] ? `${ids[field]}-error` : undefined;
  }

  const formLabel =
    inquiryType === "Product" && productName
      ? `Inquiry about ${productName}`
      : inquiryType === "Wholesale"
        ? "Wholesale inquiry form"
        : "Contact form";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={className}
      aria-label={formLabel}
      aria-busy={submitting}
    >
      {submitError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-red-50 px-3.5 py-3 text-[12px] font-medium leading-relaxed text-red-700"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.name} className="field-label">
            Full Name <span className="text-danger">*</span>
          </label>
          <input
            id={ids.name}
            name="name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Ahmed Raza"
            maxLength={100}
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            className={fieldClass}
            aria-required="true"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describedBy("name")}
            disabled={submitting}
          />
          {fieldError("name")}
        </div>

        <div>
          <label htmlFor={ids.phone} className="field-label">
            Phone / WhatsApp <span className="text-danger">*</span>
          </label>
          <input
            id={ids.phone}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            maxLength={20}
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            className={fieldClass}
            aria-required="true"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={describedBy("phone")}
            disabled={submitting}
          />
          {fieldError("phone")}
        </div>
      </div>

      {isWholesale && (
        <fieldset className="mt-4 rounded-2xl border border-violet/15 bg-violet/[0.03] p-3.5 sm:p-4">
          <legend className="px-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-violet-dark">
            Business &amp; wholesale details
          </legend>
          <p className="mb-3 text-[11px] leading-snug text-ink-500">
            Optional — these details help us prepare an accurate quote. We
            reply with pricing privately; there is no online wholesale
            ordering.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.contactPerson} className="field-label">
                Contact person
              </label>
              <input
                id={ids.contactPerson}
                name="contactPerson"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ahmed Raza"
                maxLength={100}
                value={form.contactPerson}
                onChange={(event) =>
                  updateField("contactPerson", event.target.value)
                }
                className={fieldClass}
                aria-invalid={Boolean(errors.contactPerson)}
                aria-describedby={describedBy("contactPerson")}
                disabled={submitting}
              />
              {fieldError("contactPerson")}
            </div>

            <div>
              <label htmlFor={ids.businessName} className="field-label">
                Business name
              </label>
              <input
                id={ids.businessName}
                name="businessName"
                type="text"
                autoComplete="organization"
                placeholder="e.g. Tech Solutions (Pvt) Ltd"
                maxLength={150}
                value={form.businessName}
                onChange={(event) =>
                  updateField("businessName", event.target.value)
                }
                className={fieldClass}
                aria-invalid={Boolean(errors.businessName)}
                aria-describedby={describedBy("businessName")}
                disabled={submitting}
              />
              {fieldError("businessName")}
            </div>

            <div>
              <label htmlFor={ids.whatsapp} className="field-label">
                WhatsApp number
              </label>
              <input
                id={ids.whatsapp}
                name="whatsapp"
                type="tel"
                autoComplete="tel"
                placeholder="0300 1234567"
                maxLength={20}
                value={form.whatsapp}
                onChange={(event) => updateField("whatsapp", event.target.value)}
                className={fieldClass}
                aria-invalid={Boolean(errors.whatsapp)}
                aria-describedby={describedBy("whatsapp")}
                disabled={submitting}
              />
              {fieldError("whatsapp")}
            </div>

            <div>
              <label htmlFor={ids.estimatedQuantity} className="field-label">
                Estimated quantity
              </label>
              <input
                id={ids.estimatedQuantity}
                name="estimatedQuantity"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                placeholder="e.g. 20"
                value={form.estimatedQuantity}
                onChange={(event) =>
                  updateField("estimatedQuantity", event.target.value)
                }
                className={fieldClass}
                aria-invalid={Boolean(errors.estimatedQuantity)}
                aria-describedby={describedBy("estimatedQuantity")}
                disabled={submitting}
              />
              {fieldError("estimatedQuantity")}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor={ids.productOfInterest} className="field-label">
                Product of interest
              </label>
              <input
                id={ids.productOfInterest}
                name="productOfInterest"
                type="text"
                placeholder="e.g. Lenovo ThinkPad T14, Dell Latitude 7440"
                maxLength={160}
                value={form.productOfInterest}
                onChange={(event) =>
                  updateField("productOfInterest", event.target.value)
                }
                className={fieldClass}
                aria-invalid={Boolean(errors.productOfInterest)}
                aria-describedby={describedBy("productOfInterest")}
                disabled={submitting}
              />
              {fieldError("productOfInterest")}
            </div>
          </div>
        </fieldset>
      )}

      <div className="mt-4">
        <label htmlFor={ids.email} className="field-label">
          Email Address <span className="text-danger">*</span>
        </label>
        <input
          id={ids.email}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          maxLength={254}
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
          className={fieldClass}
          aria-required="true"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={describedBy("email")}
          disabled={submitting}
        />
        {fieldError("email")}
      </div>

      <div className="mt-4">
        <label htmlFor={ids.subject} className="field-label">
          Subject <span className="text-danger">*</span>
        </label>
        <input
          id={ids.subject}
          name="subject"
          type="text"
          placeholder={
            inquiryType === "Wholesale"
              ? "e.g. Bulk order for 20 laptops"
              : "e.g. Availability and price question"
          }
          maxLength={150}
          value={form.subject}
          onChange={(event) => updateField("subject", event.target.value)}
          className={fieldClass}
          aria-required="true"
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={describedBy("subject")}
          disabled={submitting}
        />
        {fieldError("subject")}
      </div>

      <div className="mt-4">
        <label htmlFor={ids.message} className="field-label">
          Message <span className="text-danger">*</span>
        </label>
        <textarea
          id={ids.message}
          name="message"
          rows={4}
          maxLength={2000}
          placeholder={
            isWholesale
              ? "Tell us the models, specifications, quantities and delivery timeline you need..."
              : "Tell us which laptop or accessory you need, your budget or any questions..."
          }
          value={form.message}
          onChange={(event) => updateField("message", event.target.value)}
          className={`${fieldClass} resize-y`}
          aria-required="true"
          aria-invalid={Boolean(errors.message)}
          aria-describedby={describedBy("message")}
          disabled={submitting}
        />
        {fieldError("message")}
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={submitting}
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {submitting ? "Sending…" : "Send Inquiry"}
        </Button>
        <p className="text-[11px] leading-snug text-ink-500">
          We only use your details to respond to this inquiry.
        </p>
      </div>
    </form>
  );
}
