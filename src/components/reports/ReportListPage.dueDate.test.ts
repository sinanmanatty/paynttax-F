import { describe, expect, it, vi } from "vitest";

vi.mock("../../utils/printCompanyProfile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/printCompanyProfile")>()),
  createBasePrintSnapshot: vi.fn(async (params: any) => ({ ...params })),
}));

import { buildInvoicePrintData } from "./ReportListPage";

const row = (dueDate: string) => ({
  invoiceNo: "INV-1",
  invoiceDate: "2026-12-09",
  info: [{ label: "Due Date", value: dueDate }],
  details: [],
});

describe("report reprint due date", () => {
  it("a '-' placeholder falls back to the invoice date", async () => {
    const data: any = await buildInvoicePrintData(row("-"), "invoice");
    expect(data.dueDate).toBe("2026-12-09");
  });

  it("a real due date is kept", async () => {
    const data: any = await buildInvoicePrintData(row("2027-01-08"), "invoice");
    expect(data.dueDate).toBe("2027-01-08");
  });
});
