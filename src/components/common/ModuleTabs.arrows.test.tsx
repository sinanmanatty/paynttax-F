// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ModuleTabs from "./ModuleTabs";
import { useAuthStore } from "../../store/authStore";

// jsdom does no layout, so stub a 300px viewport over 900px of tabs.
const scrollStore = new WeakMap<Element, number>();
const keys = ["scrollLeft", "scrollWidth", "clientWidth"] as const;
const originals = new Map<string, PropertyDescriptor | undefined>();
let scrollBySpy: ((o: ScrollToOptions) => void) | undefined;

beforeEach(() => {
  for (const key of keys) originals.set(key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key));
  Object.defineProperty(HTMLElement.prototype, "scrollLeft", {
    configurable: true,
    get(this: HTMLElement) { return scrollStore.get(this) ?? 0; },
    set(this: HTMLElement, v: number) { scrollStore.set(this, Number(v)); },
  });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => 900 });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 300 });
  HTMLElement.prototype.scrollBy = ((o: ScrollToOptions) => scrollBySpy?.(o)) as never;
  useAuthStore.setState({ permissions: ["ALL"], role: "admin" } as never);
});

afterEach(() => {
  cleanup();
  for (const key of keys) {
    const o = originals.get(key);
    if (o) Object.defineProperty(HTMLElement.prototype, key, o);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
  }
});

describe("ModuleTabs scroll arrows", () => {
  it("shows a left and right arrow when tabs overflow; left starts disabled", () => {
    render(<MemoryRouter initialEntries={["/accounting/payment"]}><ModuleTabs type="accounting" /></MemoryRouter>);
    const left = screen.getByLabelText("Scroll tabs left") as HTMLButtonElement;
    const right = screen.getByLabelText("Scroll tabs right") as HTMLButtonElement;
    expect(left.disabled).toBe(true);
    expect(right.disabled).toBe(false);
  });

  it("right arrow scrolls the strip forward", () => {
    const calls: ScrollToOptions[] = [];
    scrollBySpy = (o) => calls.push(o);
    render(<MemoryRouter initialEntries={["/accounting/payment"]}><ModuleTabs type="accounting" /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText("Scroll tabs right"));
    expect(calls[0].left).toBeGreaterThan(0);
  });
});
