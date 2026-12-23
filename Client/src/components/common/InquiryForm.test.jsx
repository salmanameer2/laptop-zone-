import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/inquiryService", () => ({
  submitInquiry: vi.fn(),
}));

import InquiryForm from "./InquiryForm";
import { submitInquiry } from "../../services/inquiryService";

beforeEach(() => {
  submitInquiry.mockReset();
});

function fillRequiredGeneralFields() {
  fireEvent.change(screen.getByLabelText(/Full Name/i), {
    target: { value: "Sara Khan" },
  });
  fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), {
    target: { value: "0300 1234567" },
  });
  fireEvent.change(screen.getByLabelText(/Email Address/i), {
    target: { value: "sara@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/^Subject/i), {
    target: { value: "Question about laptop bags" },
  });
  fireEvent.change(screen.getByLabelText(/^Message/i), {
    target: { value: "Do you have padded laptop bags for 16-inch laptops?" },
  });
}

describe("InquiryForm", () => {
  it("renders wholesale business fields and defaults for wholesale inquiries", () => {
    render(
      <InquiryForm
        inquiryType="Wholesale"
        productName="Lenovo ThinkPad T14"
      />,
    );

    expect(
      screen.getByRole("form", { name: "Wholesale inquiry form" }),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Contact person/i)).toBeTruthy();
    expect(screen.getByLabelText(/Business name/i)).toBeTruthy();
    expect(screen.getByLabelText(/WhatsApp number/i)).toBeTruthy();
    expect(screen.getByLabelText(/Estimated quantity/i)).toBeTruthy();
    expect(screen.getByLabelText(/Product of interest/i).value).toBe(
      "Lenovo ThinkPad T14",
    );
    expect(screen.getByLabelText(/^Subject/i).value).toBe(
      "Wholesale inquiry: Lenovo ThinkPad T14",
    );
    expect(screen.getByLabelText(/^Message/i).value).toContain(
      "wholesale quote for the Lenovo ThinkPad T14",
    );
  });

  it("validates required fields, WhatsApp, and estimated quantity before submitting", async () => {
    render(<InquiryForm inquiryType="Wholesale" />);

    fireEvent.change(screen.getByLabelText(/^Subject/i), {
      target: { value: "   " },
    });
    fireEvent.change(screen.getByLabelText(/^Message/i), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/i }));

    expect(await screen.findByText("Please enter your full name.")).toBeTruthy();
    expect(screen.getByText("Email address is required.")).toBeTruthy();
    expect(screen.getByText("Phone number is required.")).toBeTruthy();
    expect(screen.getByText("Subject is required.")).toBeTruthy();
    expect(screen.getByText("Message is required.")).toBeTruthy();
    expect(submitInquiry).not.toHaveBeenCalled();

    fillRequiredGeneralFields();
    fireEvent.change(screen.getByLabelText(/WhatsApp number/i), {
      target: { value: "not-a-number" },
    });
    fireEvent.change(screen.getByLabelText(/Estimated quantity/i), {
      target: { value: "0" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/i }));

    expect(
      await screen.findByText(
        /Enter a valid WhatsApp number with 7–15 digits/i,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Estimated quantity must be a whole number between 1 and 1,000,000.",
      ),
    ).toBeTruthy();
    expect(submitInquiry).not.toHaveBeenCalled();
  });

  it("submits trimmed wholesale details and shows the confirmed success state", async () => {
    submitInquiry.mockResolvedValue({
      receipt: { id: "inq-1", inquiryType: "Wholesale", status: "New" },
      message: "Wholesale inquiry submitted successfully.",
    });

    render(
      <InquiryForm
        inquiryType="Wholesale"
        productName="Lenovo ThinkPad T14"
      />,
    );

    fillRequiredGeneralFields();
    fireEvent.change(screen.getByLabelText(/Contact person/i), {
      target: { value: "  Bilal Ahmed  " },
    });
    fireEvent.change(screen.getByLabelText(/Business name/i), {
      target: { value: "  Bilal Traders (Pvt) Ltd  " },
    });
    fireEvent.change(screen.getByLabelText(/WhatsApp number/i), {
      target: { value: " +92 300 1112223 " },
    });
    fireEvent.change(screen.getByLabelText(/Estimated quantity/i), {
      target: { value: "25" },
    });
    fireEvent.change(screen.getByLabelText(/Product of interest/i), {
      target: { value: "  Lenovo ThinkPad T14 Gen 4  " },
    });

    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/i }));

    await waitFor(() => expect(submitInquiry).toHaveBeenCalledTimes(1));
    expect(submitInquiry).toHaveBeenCalledWith({
      name: "Sara Khan",
      email: "sara@example.com",
      phone: "0300 1234567",
      inquiryType: "Wholesale",
      productId: undefined,
      subject: "Question about laptop bags",
      message: "Do you have padded laptop bags for 16-inch laptops?",
      contactPerson: "Bilal Ahmed",
      businessName: "Bilal Traders (Pvt) Ltd",
      whatsapp: "+92 300 1112223",
      productOfInterest: "Lenovo ThinkPad T14 Gen 4",
      estimatedQuantity: "25",
    });

    expect(await screen.findByText("Inquiry sent!")).toBeTruthy();
    expect(
      screen.getByText("Wholesale inquiry submitted successfully."),
    ).toBeTruthy();
    expect(screen.getByText(/Thank you, Sara\./)).toBeTruthy();
  });

  it("keeps general inquiries free of wholesale fields", async () => {
    submitInquiry.mockResolvedValue({
      receipt: { id: "inq-2", inquiryType: "General", status: "New" },
      message: "Inquiry submitted successfully.",
    });

    render(<InquiryForm />);

    expect(screen.queryByLabelText(/Business name/i)).toBeNull();
    expect(screen.queryByLabelText(/Estimated quantity/i)).toBeNull();
    expect(screen.queryByLabelText(/Contact person/i)).toBeNull();

    fillRequiredGeneralFields();
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/i }));

    await waitFor(() => expect(submitInquiry).toHaveBeenCalledTimes(1));
    const payload = submitInquiry.mock.calls[0][0];
    expect(payload.inquiryType).toBe("General");
    expect(payload).not.toHaveProperty("contactPerson");
    expect(payload).not.toHaveProperty("businessName");
    expect(payload).not.toHaveProperty("whatsapp");
    expect(payload).not.toHaveProperty("estimatedQuantity");
    expect(payload).not.toHaveProperty("productOfInterest");
  });

  it("shows a server-returned validation error without showing the success state", async () => {
    submitInquiry.mockRejectedValue({
      message: "Validation failed.",
      errors: ["A valid WhatsApp number is required."],
    });

    render(<InquiryForm inquiryType="Wholesale" />);
    fillRequiredGeneralFields();
    fireEvent.change(screen.getByLabelText(/WhatsApp number/i), {
      target: { value: "03001234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/i }));

    expect(
      await screen.findByText("A valid WhatsApp number is required."),
    ).toBeTruthy();
    expect(screen.queryByText("Inquiry sent!")).toBeNull();
  });
});
