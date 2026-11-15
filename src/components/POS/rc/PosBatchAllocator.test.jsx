// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PosBatchAllocator from "./PosBatchAllocator";

vi.mock("../../../services/inventory/batchService", () => ({
  getBatches: vi.fn().mockResolvedValue({ data: { data: [
    { id: 11, batch_no: "LOT-11", quantity: 20 },
    { id: 12, batch_no: "LOT-12", quantity: 40 },
  ] } }),
}));

afterEach(cleanup);

it("adds multiple batches and shows base-unit allocation", async () => {
  const onChange = vi.fn();
  const { rerender } = render(<PosBatchAllocator productId={3} qty={1} factor={50}
    allocations={[]} onChange={onChange} />);
  await waitFor(() => expect(screen.getByText("LOT-11 (20 available)")).toBeTruthy());
  fireEvent.change(screen.getByLabelText("Add POS batch"), { target: { value: "11" } });
  expect(onChange).toHaveBeenCalledWith([{ batch_id: 11, base_qty: "" }]);
  rerender(<PosBatchAllocator productId={3} qty={1} factor={50}
    allocations={[{ batch_id: 11, base_qty: "20" }]} onChange={onChange} />);
  fireEvent.change(screen.getByLabelText("Add POS batch"), { target: { value: "12" } });
  expect(onChange).toHaveBeenLastCalledWith([
    { batch_id: 11, base_qty: "20" }, { batch_id: 12, base_qty: "" },
  ]);
  rerender(<PosBatchAllocator productId={3} qty={1} factor={50}
    allocations={[{ batch_id: 11, base_qty: "20" }, { batch_id: 12, base_qty: "30" }]}
    onChange={onChange} />);
  expect(screen.getByText("Allocated 50 of approximately 50 base units")).toBeTruthy();
  fireEvent.click(screen.getAllByText("Remove")[0]);
  expect(onChange).toHaveBeenLastCalledWith([{ batch_id: 12, base_qty: "30" }]);
});
