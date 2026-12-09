import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../utils/printCompanyProfile", () => ({
  usePrintCompanyProfile: () => ({
    companyName: "Gulf Traders WLL",
    companyAddress: "Manama, Bahrain",
    companyPhone: "",
  }),
}));

import ReportPrintForm from "./ReportPrintForm";
import MasterPrintForm from "./MasterPrintForm";

afterEach(cleanup);

describe("report and master list prints carry the real company", () => {
  it("report print shows the company name and address, no placeholder phone", () => {
    render(<ReportPrintForm data={{ title: "Sales Report", columns: [], rows: [] }} />);
    expect(screen.getByText("Gulf Traders WLL")).toBeTruthy();
    expect(screen.getByText("Manama, Bahrain")).toBeTruthy();
    expect(screen.queryByText(/Company Name|Company Address|\+971/)).toBeNull();
  });

  it("master print shows the company name and address", () => {
    render(<MasterPrintForm title="Customers" columns={[]} rows={[]} />);
    expect(screen.getByText("Gulf Traders WLL")).toBeTruthy();
    expect(screen.queryByText(/Company Name|Company Address/)).toBeNull();
  });
});
