// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, updateSetting: vi.fn() }));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, updateSetting: state.updateSetting, settingsReady: true }),
}));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import RestaurantTemplatesPage from "./RestaurantTemplatesPage";

const own = { id: "r1", name: "Mine", blocks: [{ id: "b1", type: "shop_name", visible: true, align: "center", size: 1 }] };

const mount = (settings: Record<string, unknown>) => {
  state.settings = { thermalReceiptWidth: "80mm", thermalFontSize: "normal", ...settings };
  render(<MemoryRouter><RestaurantTemplatesPage /></MemoryRouter>);
};

afterEach(() => { cleanup(); state.updateSetting.mockReset(); });

describe("RestaurantTemplatesPage", () => {
  it("marks classic in use by default and picks a preset", () => {
    mount({});
    expect(screen.getAllByText("In use")).toHaveLength(1);
    fireEvent.click(screen.getAllByText("Use this")[0]);
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillLayout", expect.any(String));
    expect(state.updateSetting).not.toHaveBeenCalledWith("restaurantBillLayout", "classic");
  });

  it("lists own layouts, picks one as custom and deletes after confirm", () => {
    mount({ restaurantBillLayout: "classic", restaurantBillTemplates: [own] });
    expect(screen.getByText("Mine")).toBeDefined();
    fireEvent.click(screen.getAllByText("Use this")[0]);
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillTemplateId", "r1");
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillLayout", "custom");
    fireEvent.click(screen.getByLabelText("Delete Mine"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillTemplates", []);
  });
});
