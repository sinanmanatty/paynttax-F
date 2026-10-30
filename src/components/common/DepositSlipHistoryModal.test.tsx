// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import DepositSlipHistoryModal from "./DepositSlipHistoryModal";
import * as chequeDepositService from "../../services/accounting/chequeDepositService";

vi.mock("../../services/accounting/chequeDepositService", () => ({
  getDepositSlips: vi.fn(),
  getDepositSlipById: vi.fn(),
  voidDepositSlip: vi.fn(),
  clearDepositSlipItems: vi.fn(),
}));

describe("DepositSlipHistoryModal", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const mockSlips = [
    {
      id: 1,
      slip_number: "DS-0001",
      deposit_date: "2026-10-25",
      bank_id: 10,
      bank_name: "HDFC Bank",
      total_amount: 1500.0,
      cheque_count: 2,
      status: "Deposited",
      created_by: "test_admin",
      created_at: "2026-10-25T10:00:00",
    },
  ];

  const mockDetail = {
    ...mockSlips[0],
    items: [
      {
        id: 101,
        source_type: "receipt",
        source_id: 50,
        cheque_number: "CHQ-001",
        cheque_date: "2026-10-20",
        amount: 700.0,
        party_name: "Customer A",
        status: "Deposited",
      },
      {
        id: 102,
        source_type: "receipt",
        source_id: 51,
        cheque_number: "CHQ-002",
        cheque_date: "2026-10-21",
        amount: 800.0,
        party_name: "Customer B",
        status: "Deposited",
      },
    ],
  };

  it("renders deposit slips list on open and loads detail when clicked", async () => {
    vi.mocked(chequeDepositService.getDepositSlips).mockResolvedValue({ success: true, data: mockSlips });
    vi.mocked(chequeDepositService.getDepositSlipById).mockResolvedValue({ success: true, data: mockDetail });

    render(
      <DepositSlipHistoryModal
        isOpen={true}
        onClose={vi.fn()}
        currency="INR"
        canVoid={true}
      />
    );

    // Verify slip list item is rendered
    expect(await screen.findByText("DS-0001")).toBeDefined();
    expect(screen.getByText("HDFC Bank")).toBeDefined();

    // Click to view detail
    fireEvent.click(screen.getByText("DS-0001"));

    // Verify detail loaded
    expect(await screen.findByText("Included Cheques (2)")).toBeDefined();
    expect(screen.getByText("CHQ-001")).toBeDefined();
    expect(screen.getByText("CHQ-002")).toBeDefined();
    expect(screen.getByText("Customer A")).toBeDefined();
  });

  it("prompts for void reason and triggers voidDepositSlip", async () => {
    vi.mocked(chequeDepositService.getDepositSlips).mockResolvedValue({ success: true, data: mockSlips });
    vi.mocked(chequeDepositService.getDepositSlipById).mockResolvedValue({ success: true, data: mockDetail });
    vi.mocked(chequeDepositService.voidDepositSlip).mockResolvedValue({ success: true });

    const onSlipVoided = vi.fn();

    render(
      <DepositSlipHistoryModal
        isOpen={true}
        onClose={vi.fn()}
        currency="INR"
        canVoid={true}
        onSlipVoided={onSlipVoided}
      />
    );

    // Open detail
    fireEvent.click(await screen.findByText("DS-0001"));
    expect(await screen.findByText("Void Deposit Slip")).toBeDefined();

    // Click void button
    fireEvent.click(screen.getByText("Void Deposit Slip"));

    // Verify textarea prompt
    const textarea = screen.getByPlaceholderText(/e\.g\. Cheque omitted/i);
    expect(textarea).toBeDefined();

    // Fill reason and confirm
    fireEvent.change(textarea, { target: { value: "Wrong bank selected by mistake" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Void" }));

    await waitFor(() => {
      expect(chequeDepositService.voidDepositSlip).toHaveBeenCalledWith(1, "Wrong bank selected by mistake");
      expect(onSlipVoided).toHaveBeenCalled();
    });
  });

  it("requires confirmation before clearance and cancelling confirmation makes no API call", async () => {
    const mockDetailWithEligible = {
      ...mockSlips[0],
      items: [
        {
          id: 101,
          source_type: "receipt",
          source_id: 50,
          cheque_number: "CHQ-001",
          cheque_date: "2026-10-20",
          amount: 700.0,
          party_name: "Customer A",
          status: "Deposited",
          can_clear: true,
        },
      ],
    };

    vi.mocked(chequeDepositService.getDepositSlips).mockResolvedValue({ success: true, data: mockSlips });
    vi.mocked(chequeDepositService.getDepositSlipById).mockResolvedValue({ success: true, data: mockDetailWithEligible });

    render(
      <DepositSlipHistoryModal
        isOpen={true}
        onClose={vi.fn()}
        currency="INR"
        canVoid={true}
        canClear={true}
      />
    );

    fireEvent.click(await screen.findByText("DS-0001"));
    const chq1Checkbox = await screen.findByLabelText("Select cheque CHQ-001");
    fireEvent.click(chq1Checkbox);

    const clearBtn = screen.getByRole("button", { name: /Clear Selected \(1\)/i });
    fireEvent.click(clearBtn);

    // Confirmation dialog appears with details
    expect(await screen.findByRole("heading", { name: "Confirm Batch Clearance" })).toBeDefined();
    expect(screen.getByText("1 cheque")).toBeDefined();
    expect(screen.getByText("Total Selected Amount:")).toBeDefined();
    expect(screen.getAllByText(/700\.00/).length).toBeGreaterThan(0);

    // Cancel confirmation
    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    fireEvent.click(cancelBtn);

    // Verify dialog closed and NO api call made
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Confirm Batch Clearance" })).toBeNull();
    });
    expect(chequeDepositService.clearDepositSlipItems).not.toHaveBeenCalled();
  });

  it("supports partial clearance and keeps toolbar available for subsequent batch clearance until fully cleared", async () => {
    const initialSlip = {
      ...mockSlips[0],
      status: "Deposited",
      items: [
        {
          id: 101,
          source_type: "receipt",
          source_id: 50,
          cheque_number: "CHQ-001",
          cheque_date: "2026-10-20",
          amount: 700.0,
          party_name: "Customer A",
          status: "Deposited",
          can_clear: true,
        },
        {
          id: 102,
          source_type: "receipt",
          source_id: 51,
          cheque_number: "CHQ-002",
          cheque_date: "2026-10-21",
          amount: 800.0,
          party_name: "Customer B",
          status: "Deposited",
          can_clear: true,
        },
      ],
    };

    const partiallyClearedSlip = {
      ...mockSlips[0],
      status: "Partially Cleared",
      items: [
        {
          id: 101,
          source_type: "receipt",
          source_id: 50,
          cheque_number: "CHQ-001",
          cheque_date: "2026-10-20",
          amount: 700.0,
          party_name: "Customer A",
          status: "Cleared",
          cleared_date: "2026-10-30",
          can_clear: false,
        },
        {
          id: 102,
          source_type: "receipt",
          source_id: 51,
          cheque_number: "CHQ-002",
          cheque_date: "2026-10-21",
          amount: 800.0,
          party_name: "Customer B",
          status: "Deposited",
          can_clear: true,
        },
      ],
    };

    const fullyClearedSlip = {
      ...mockSlips[0],
      status: "Cleared",
      items: [
        {
          id: 101,
          source_type: "receipt",
          source_id: 50,
          cheque_number: "CHQ-001",
          cheque_date: "2026-10-20",
          amount: 700.0,
          party_name: "Customer A",
          status: "Cleared",
          cleared_date: "2026-10-30",
          can_clear: false,
        },
        {
          id: 102,
          source_type: "receipt",
          source_id: 51,
          cheque_number: "CHQ-002",
          cheque_date: "2026-10-21",
          amount: 800.0,
          party_name: "Customer B",
          status: "Cleared",
          cleared_date: "2026-10-30",
          can_clear: false,
        },
      ],
    };

    vi.mocked(chequeDepositService.getDepositSlips).mockResolvedValue({
      success: true,
      data: [{ ...mockSlips[0], status: "Deposited" }],
    });
    vi.mocked(chequeDepositService.getDepositSlipById)
      .mockResolvedValueOnce({ success: true, data: initialSlip })
      .mockResolvedValueOnce({ success: true, data: partiallyClearedSlip })
      .mockResolvedValueOnce({ success: true, data: fullyClearedSlip });

    vi.mocked(chequeDepositService.clearDepositSlipItems).mockResolvedValue({
      success: true,
      message: "Batch clearance completed",
    });

    const onSlipVoided = vi.fn();

    render(
      <DepositSlipHistoryModal
        isOpen={true}
        onClose={vi.fn()}
        currency="INR"
        canVoid={true}
        canClear={true}
        onSlipVoided={onSlipVoided}
      />
    );

    // 1. Open initial slip
    fireEvent.click(await screen.findByText("DS-0001"));
    expect(await screen.findByText("Select All Eligible (2)")).toBeDefined();

    // 2. Select first cheque (CHQ-001)
    fireEvent.click(screen.getByLabelText("Select cheque CHQ-001"));
    fireEvent.click(screen.getByRole("button", { name: /Clear Selected \(1\)/i }));

    // Confirm dialog shows 1 cheque and $700
    expect(await screen.findByRole("heading", { name: "Confirm Batch Clearance" })).toBeDefined();
    expect(screen.getByText("1 cheque")).toBeDefined();
    expect(screen.getByText("Total Selected Amount:")).toBeDefined();
    expect(screen.getAllByText(/700\.00/).length).toBeGreaterThan(0);

    // Confirm batch clearance 1
    fireEvent.click(screen.getByRole("button", { name: "Confirm Batch Clearance" }));

    await waitFor(() => {
      expect(chequeDepositService.clearDepositSlipItems).toHaveBeenCalledWith(
        1,
        [50],
        expect.any(String)
      );
    });

    // 3. Now slip is "Partially Cleared":
    // Toolbar MUST still be visible with 1 eligible cheque (CHQ-002)
    expect(await screen.findByText("Select All Eligible (1)")).toBeDefined();

    // CHQ-001 is now Cleared, so has no checkbox
    expect(screen.queryByLabelText("Select cheque CHQ-001")).toBeNull();

    // CHQ-002 has checkbox
    const chq2Checkbox = screen.getByLabelText("Select cheque CHQ-002");
    expect(chq2Checkbox).toBeDefined();
    fireEvent.click(chq2Checkbox);

    // 4. Clear second cheque (CHQ-002)
    fireEvent.click(screen.getByRole("button", { name: /Clear Selected \(1\)/i }));

    expect(await screen.findByRole("heading", { name: "Confirm Batch Clearance" })).toBeDefined();
    expect(screen.getByText("Total Selected Amount:")).toBeDefined();
    expect(screen.getAllByText(/800\.00/).length).toBeGreaterThan(0);

    // Confirm batch clearance 2
    fireEvent.click(screen.getByRole("button", { name: "Confirm Batch Clearance" }));

    await waitFor(() => {
      expect(chequeDepositService.clearDepositSlipItems).toHaveBeenCalledWith(
        1,
        [51],
        expect.any(String)
      );
    });

    // 5. Now slip is fully Cleared:
    // Toolbar MUST NOT be rendered
    await waitFor(() => {
      expect(screen.queryByText(/Select All Eligible/)).toBeNull();
      expect(screen.queryByRole("button", { name: /Clear Selected/i })).toBeNull();
    });
  });
});
