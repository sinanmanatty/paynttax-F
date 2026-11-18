import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AssistantWidget from "./AssistantWidget";

vi.mock("./AssistantViews", () => ({ default: () => <div>views</div> }));
const renderW = () => render(<MemoryRouter><AssistantWidget /></MemoryRouter>);
import { useAuthStore } from "../../store/authStore";

const status = vi.fn();
const ask = vi.fn();
vi.mock("../../services/assistantService", () => ({
  getAssistantStatus: () => status(),
  askAssistant: (m: unknown, lang: unknown) => ask(m, lang),
}));

describe("AssistantWidget", () => {
  beforeEach(() => {
    status.mockReset();
    ask.mockReset();
  });

  it("stays hidden for platform roles and when switched off", async () => {
    useAuthStore.setState({ role: "administrator" } as never);
    status.mockResolvedValue({ enabled: true, tools: [] });
    const { container, unmount } = renderW();
    expect(container.innerHTML).toBe("");
    expect(status).not.toHaveBeenCalled();
    unmount();

    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: false, tools: [] });
    const r2 = renderW();
    await waitFor(() => expect(status).toHaveBeenCalled());
    expect(r2.container.innerHTML).toBe("");
  });

  it("sends the question and shows the reply", async () => {
    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: true, tools: ["sales_summary"] });
    ask.mockResolvedValue({ reply: "Sales today: 150", toolsUsed: ["sales_summary"], views: [], links: [{ label: "Sales Report", path: "/report/sales-report" }] });
    renderW();
    fireEvent.click(await screen.findByLabelText("Open assistant"));
    fireEvent.click(screen.getByText("Today's sales"));
    expect(await screen.findByText("Sales today: 150")).toBeTruthy();
    expect(ask).toHaveBeenCalledWith([{ role: "user", content: "Today's sales" }], "en");
    expect(screen.getByText("Open Sales Report")).toBeTruthy();
  });
});
