import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, apiRequest: vi.fn() };
});

import { apiRequest } from "./api";
import {
  deleteInquiry,
  fetchAdminInquiries,
  submitInquiry,
  updateInquiryNotes,
  updateInquiryStatus,
} from "./inquiryService";

beforeEach(() => {
  apiRequest.mockReset();
});

describe("submitInquiry", () => {
  it("maps a wholesale inquiry and omits empty optional fields", async () => {
    apiRequest.mockResolvedValue({
      message: "Wholesale inquiry submitted successfully.",
      data: {
        id: "inq-1",
        inquiryType: "Wholesale",
        status: "New",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    });

    const result = await submitInquiry({
      name: "Bilal Ahmed",
      email: "buyer@example.com",
      phone: "+92 300 1112223",
      inquiryType: "Wholesale",
      productId: "prod-1",
      contactPerson: "  Bilal Ahmed  ",
      businessName: "  Bilal Traders (Pvt) Ltd  ",
      whatsapp: "+92 300 1112223",
      productOfInterest: "  Lenovo ThinkPad T14  ",
      estimatedQuantity: "25",
      subject: "Bulk quote for office",
      message: "We need 25 ThinkPads for our new office.",
      // Client-managed fields must never be forwarded.
      status: "Resolved",
      internalNotes: "should not be sent",
      isRead: true,
    });

    expect(apiRequest).toHaveBeenCalledTimes(1);
    const call = apiRequest.mock.calls[0][0];
    expect(call.url).toBe("/inquiries");
    expect(call.method).toBe("post");
    expect(call.data).toEqual({
      customerName: "Bilal Ahmed",
      email: "buyer@example.com",
      phone: "+92 300 1112223",
      inquiryType: "Wholesale",
      subject: "Bulk quote for office",
      message: "We need 25 ThinkPads for our new office.",
      product: "prod-1",
      contactPerson: "Bilal Ahmed",
      businessName: "Bilal Traders (Pvt) Ltd",
      whatsapp: "+92 300 1112223",
      productOfInterest: "Lenovo ThinkPad T14",
      estimatedQuantity: 25,
    });
    expect(call.data).not.toHaveProperty("status");
    expect(call.data).not.toHaveProperty("internalNotes");
    expect(call.data).not.toHaveProperty("isRead");

    expect(result).toEqual({
      receipt: {
        id: "inq-1",
        inquiryType: "Wholesale",
        status: "New",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      message: "Wholesale inquiry submitted successfully.",
    });
  });

  it("keeps general inquiries compact when optional wholesale fields are absent or blank", async () => {
    apiRequest.mockResolvedValue({
      message: "Inquiry submitted successfully",
      data: { id: "inq-2", inquiryType: "General", status: "New" },
    });

    await submitInquiry({
      name: "Sara Khan",
      email: "sara@example.com",
      phone: "0300 1234567",
      subject: "General question",
      message: "Do you offer laptop bags?",
      contactPerson: "   ",
      businessName: "",
      whatsapp: null,
      productOfInterest: "  ",
      estimatedQuantity: "",
    });

    const payload = apiRequest.mock.calls[0][0].data;
    expect(payload).toEqual({
      customerName: "Sara Khan",
      email: "sara@example.com",
      phone: "0300 1234567",
      inquiryType: "General",
      subject: "General question",
      message: "Do you offer laptop bags?",
    });
    expect(payload).not.toHaveProperty("product");
    expect(payload).not.toHaveProperty("estimatedQuantity");
    expect(payload).not.toHaveProperty("businessName");
    expect(payload).not.toHaveProperty("whatsapp");
  });
});

describe("admin inquiry helpers", () => {
  it("maps admin filters to backend query names", async () => {
    apiRequest.mockResolvedValue({
      message: "",
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    await fetchAdminInquiries({
      type: "wholesale",
      status: "new",
      read: "unread",
      search: "Bilal",
      page: 1,
      limit: 20,
    });

    expect(apiRequest).toHaveBeenCalledWith({
      url: "/inquiries",
      method: "get",
      params: {
        inquiryType: "Wholesale",
        status: "New",
        isRead: "false",
        search: "Bilal",
        page: 1,
        limit: 20,
      },
    });
  });

  it("uses the dedicated notes, status, and delete endpoints", async () => {
    apiRequest.mockResolvedValue({
      data: {
        id: "inq-1",
        inquiryType: "Wholesale",
        status: "In Progress",
        internalNotes: "Call back Friday",
      },
    });

    await updateInquiryNotes("inq-1", "Call back Friday");
    expect(apiRequest).toHaveBeenLastCalledWith({
      url: "/inquiries/inq-1/notes",
      method: "patch",
      data: { internalNotes: "Call back Friday" },
    });

    await updateInquiryStatus("inq-1", "in_progress");
    expect(apiRequest).toHaveBeenLastCalledWith({
      url: "/inquiries/inq-1/status",
      method: "patch",
      data: { status: "In Progress" },
    });

    apiRequest.mockResolvedValue({ data: { id: "inq-1" } });
    await deleteInquiry("inq-1");
    expect(apiRequest).toHaveBeenLastCalledWith({
      url: "/inquiries/inq-1",
      method: "delete",
    });
  });
});
