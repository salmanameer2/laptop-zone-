import { Info } from "lucide-react";
import PageHeader from "../components/common/PageHeader";
import { useSiteSettings } from "../context/SiteSettingsContext";
import usePageMeta from "../hooks/usePageMeta";

function PolicyLayout({ title, eyebrow, description, path, sections }) {
  usePageMeta({ title, description, path });

  return (
    <>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        breadcrumb={[{ label: title }]}
      />

      <section className="container-x py-10 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-[12.5px] leading-relaxed text-ink-600">
            <Info
              className="mt-0.5 size-4 shrink-0 text-brand"
              aria-hidden="true"
            />
            <p>
              <span className="font-bold text-ink">Template notice: </span>
              This page contains placeholder policy copy for the Phase 1
              website build and should be reviewed and finalised before launch.
            </p>
          </div>

          <div className="mt-8 space-y-8">
            {sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-ink sm:text-[21px]">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="mt-2.5 text-[13.5px] leading-relaxed text-ink-600"
                  >
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <p className="mt-9 border-t border-line pt-5 text-[12px] text-ink-500">
            Last updated: December 2026
          </p>
        </div>
      </section>
    </>
  );
}

/**
 * Privacy Policy — placeholder copy for Phase 1.
 */
export function PrivacyPolicy() {
  const { business } = useSiteSettings();
  return (
    <PolicyLayout
      eyebrow="Your Information"
      title="Privacy Policy"
      path="/privacy-policy"
      description={`How ${business.name} collects, uses and protects the information you share with us.`}
      sections={[
        {
          heading: "1. Information We Collect",
          paragraphs: [
            "When you submit an inquiry, request a wholesale quote or subscribe to our newsletter, we may collect details such as your name, phone number, WhatsApp number, email address and the message you send us.",
            "We only ask for the information we need to respond to your request and provide our products and services.",
          ],
        },
        {
          heading: "2. How We Use Your Information",
          paragraphs: [
            "We use your details to respond to inquiries, confirm product availability, arrange delivery and share updates you have asked to receive. We do not sell or rent your personal information to third parties.",
          ],
        },
        {
          heading: "3. WhatsApp & Third-Party Services",
          paragraphs: [
            "Choosing a WhatsApp button opens a chat in WhatsApp. Your use of WhatsApp is governed by WhatsApp's own privacy terms. Messages you send us on WhatsApp are used only to help with your inquiry.",
          ],
        },
        {
          heading: "4. Cookies & Analytics",
          paragraphs: [
            "Our website may use essential cookies or privacy-friendly analytics to understand how visitors use the site. Any analytics tools added before launch will be described in this policy.",
          ],
        },
        {
          heading: "5. Your Choices & Contact",
          paragraphs: [
            `You can ask us to update or delete the personal information you have shared with us at any time by emailing ${business.email} or calling ${business.phoneDisplay}.`,
          ],
        },
      ]}
    />
  );
}

/**
 * Terms of Service — placeholder copy for Phase 1.
 */
export function TermsOfService() {
  const { business } = useSiteSettings();
  return (
    <PolicyLayout
      eyebrow="Using Our Website"
      title="Terms of Service"
      path="/terms-of-service"
      description={`The basic terms that apply when you browse the ${business.name} website or contact us about a product.`}
      sections={[
        {
          heading: "1. About This Website",
          paragraphs: [
            "This website showcases laptops, accessories and wholesale options offered by Laptop Zone By JK in Lahore, Pakistan. By browsing or contacting us through this site, you agree to these terms.",
          ],
        },
        {
          heading: "2. Products, Prices & Availability",
          paragraphs: [
            "Product descriptions, specifications and prices are provided for general information and may change without notice. Availability is not guaranteed until confirmed by our team on WhatsApp or by phone.",
            "Images are for illustration only. Actual product colour, packaging and bundled accessories may vary slightly by batch.",
          ],
        },
        {
          heading: "3. Condition & Warranty",
          paragraphs: [
            "New, used and refurbished products are clearly labelled. Warranty terms differ by condition and product; the applicable warranty is stated in each product's specifications and confirmed at the time of purchase.",
          ],
        },
        {
          heading: "4. Orders & Payments",
          paragraphs: [
            "Inquiries made through this website or WhatsApp are requests for information and do not create a binding order. An order is confirmed only after our team confirms stock, final price, payment method and delivery arrangements.",
          ],
        },
        {
          heading: "5. Wholesale Pricing",
          paragraphs: [
            "Wholesale and bulk pricing is available on request for qualifying orders and is shared privately by our team. Wholesale rates are not published on the public website and may change based on quantity and availability.",
          ],
        },
        {
          heading: "6. Contact",
          paragraphs: [
            `Questions about these terms? Reach us at ${business.email} or ${business.phoneDisplay}.`,
          ],
        },
      ]}
    />
  );
}
