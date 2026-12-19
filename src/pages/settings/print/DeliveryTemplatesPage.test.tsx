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

import DeliveryTemplatesPage from "./DeliveryTemplatesPage";

const own = { id: "r1", name: "Mine", blocks: [{ id: "b1", type: "shop_name", visible: true, align: "center", size: 1 }] };

const mount = (settings: Record<string, unknown>) => {
  state.settings = { ...settings };
  render(<MemoryRouter><DeliveryTemplatesPage /></MemoryRouter>);
};

afterEach(() => { cleanup(); state.updateSetting.mockReset(); });

describe("DeliveryTemplatesPage", () => {
  it("marks the Standard preset in use by default and picks another", () => {
    mount({});
    expect(screen.getAllByText("In use")).toHaveLength(1);
    fireEvent.click(screen.getAllByText("Use this")[0]);
    expect(state.updateSetting).toHaveBeenCalledWith("deliveryLayout", expect.any(String));
    expect(screen.queryByText("Classic")).toBeNull();
  });

  it("lists own layouts, picks one as custom and deletes after confirm", () => {
    mount({ deliveryTemplates: [own] });
    expect(screen.getByText("Mine")).toBeDefined();
    fireEvent.click(screen.getAllByText("Use this")[0]);
    expect(state.updateSetting).toHaveBeenCalledWith("deliveryTemplateId", "r1");
    expect(state.updateSetting).toHaveBeenCalledWith("deliveryLayout", "custom");
    fireEvent.click(screen.getByLabelText("Delete Mine"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(state.updateSetting).toHaveBeenCalledWith("deliveryTemplates", []);
  });
});

describe("DeliveryTemplatesPage designer links", () => {
  it("has Open Designer, customise on a preset and edit on an own layout", () => {
    mount({ deliveryTemplates: [own] });
    expect(screen.getByRole("button", { name: "Open Designer" })).toBeDefined();
    expect(screen.getByLabelText("Customise Compact slip")).toBeDefined();
    expect(screen.getByLabelText("Edit Mine")).toBeDefined();
  });
});
