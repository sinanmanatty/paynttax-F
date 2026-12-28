import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NoBillReturnModal from "./NoBillReturnModal";
import { createNoBillSalesReturn, lookupSalesReturnUnitByIdentifier } from "../../services/billing/salesReturnService";

vi.mock("../../services/billing/salesReturnService", () => ({
  lookupSalesReturnUnitByIdentifier: vi.fn(),
  createNoBillSalesReturn: vi.fn(),
}));
vi.mock("../../services/creations/employeeService", () => ({
  getEmployeeSelection: vi.fn(() => Promise.resolve({ data: { data: { employees: [] } } })),
}));

const found = (customerId: number | null) => ({
  data: {
    data: {
      id: 9, status: "sold", serial_number: "SN1", product: { id: 1, name: "Laptop" }, sale_availability: "linked",
      sale: { invoice_id: 3, invoice_no: "INV-3", customer_id: customerId, customer_name: "Buyer", rate: 10 },
    },
  },
});

let cashNote = false;

async function returnUnit(customerId: number | null) {
  vi.mocked(lookupSalesReturnUnitByIdentifier).mockResolvedValue(found(customerId) as never);
  render(<NoBillReturnModal open onClose={() => {}} />);
  fireEvent.change(screen.getByPlaceholderText(/exact IMEI/), { target: { value: "SN1" } });
  fireEvent.click(screen.getByText("Search"));
  await screen.findByText("Laptop");
  cashNote = !!screen.queryByText(/paid back in cash/);
  fireEvent.click(screen.getByText("Create Return"));
  await waitFor(() => expect(createNoBillSalesReturn).toHaveBeenCalled());
  return vi.mocked(createNoBillSalesReturn).mock.calls[0][0];
}

describe("Return by IMEI refund method", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createNoBillSalesReturn).mockResolvedValue({ data: { data: { return_no: "RET-1" } } } as never);
  });

  it("refunds a walk-in Cash Sale in cash", async () => {
    expect((await returnUnit(null)).refund_method).toBe("CASH");
    expect(cashNote).toBe(true);
  });

  it("credits a named customer's account", async () => {
    expect((await returnUnit(5)).refund_method).toBe("CREDIT_NOTE");
  });
});
