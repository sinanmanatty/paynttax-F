import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AssistantWidget from "./AssistantWidget";

vi.mock("./AssistantViews", () => ({ default: () => <div>views</div> }));
const renderW = () => render(<MemoryRouter><AssistantWidget /></MemoryRouter>);
import { useAuthStore } from "../../store/authStore";

const status = vi.fn();
const ask = vi.fn();
let userPref = true;

vi.mock("../../services/assistantService", () => ({
  getAssistantStatus: () => status(),
  askAssistant: (m: unknown, lang: unknown) => ask(m, lang),
  getAssistantUserPreference: () => userPref,
  setAssistantUserPreference: (v: boolean) => {
    userPref = v;
    window.dispatchEvent(new CustomEvent("paynttax-assistant-preference-changed", { detail: { enabled: v } }));
  },
  ASSISTANT_PREF_KEY: "paynttax_assistant_enabled",
}));

describe("AssistantWidget", () => {
  beforeEach(() => {
    status.mockReset();
    ask.mockReset();
    userPref = true;
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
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

  it("stays hidden when user preference is disabled in settings", async () => {
    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: true, tools: ["sales_summary"] });
    userPref = false;

    const { container } = renderW();
    await waitFor(() => expect(status).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });

  it("dynamically shows and hides when custom preference event fires", async () => {
    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: true, tools: ["sales_summary"] });
    userPref = true;

    renderW();
    expect(await screen.findByLabelText("Open assistant")).toBeTruthy();

    // Fire event turning off
    window.dispatchEvent(new CustomEvent("paynttax-assistant-preference-changed", { detail: { enabled: false } }));
    await waitFor(() => {
      expect(screen.queryByLabelText("Open assistant")).toBeNull();
    });

    // Fire event turning back on
    window.dispatchEvent(new CustomEvent("paynttax-assistant-preference-changed", { detail: { enabled: true } }));
    expect(await screen.findByLabelText("Open assistant")).toBeTruthy();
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

  it("supports dragging the floating launcher button", async () => {
    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: true, tools: ["sales_summary"] });
    renderW();

    const launcher = await screen.findByLabelText("Open assistant");
    const prevLeft = launcher.style.left;
    const prevTop = launcher.style.top;

    // Pointer down and drag
    fireEvent.pointerDown(launcher, { button: 0, clientX: 500, clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(launcher, { clientX: 450, clientY: 420, pointerId: 1 });
    fireEvent.pointerUp(launcher, { clientX: 450, clientY: 420, pointerId: 1 });

    // The position should have updated
    expect(launcher.style.left).not.toBe(prevLeft);
    expect(launcher.style.top).not.toBe(prevTop);
  });

  it("supports dragging the open chat window by its header", async () => {
    useAuthStore.setState({ role: "admin" } as never);
    status.mockResolvedValue({ enabled: true, tools: ["sales_summary"] });
    renderW();

    const launcher = await screen.findByLabelText("Open assistant");
    fireEvent.click(launcher);

    const header = await screen.findByTitle("Drag header to move window");
    const chatWindow = header.parentElement!;

    const prevLeft = chatWindow.style.left;
    const prevTop = chatWindow.style.top;

    fireEvent.pointerDown(header, { button: 0, clientX: 600, clientY: 400, pointerId: 2 });
    fireEvent.pointerMove(header, { clientX: 500, clientY: 350, pointerId: 2 });
    fireEvent.pointerUp(header, { clientX: 500, clientY: 350, pointerId: 2 });

    expect(chatWindow.style.left).not.toBe(prevLeft);
    expect(chatWindow.style.top).not.toBe(prevTop);
  });
});
