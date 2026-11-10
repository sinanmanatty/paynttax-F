// @vitest-environment jsdom
import { describe, expect, it, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ModuleTabs from "./ModuleTabs";
import { useAuthStore } from "../../store/authStore";

// jsdom does no layout: every offset/width is 0, so after the saved offset (120) is
// restored the active tab looks left of the viewport and the "nudge" scrolls back to 0.
// Stub a 300px viewport and 80px tabs at offset 200 (inside a viewport scrolled to 120);
// scrollLeft is stubbed per element so the test does not depend on jsdom internals.
const scrollStore = new WeakMap<Element, number>();
const stubbed = ["scrollLeft", "offsetLeft", "clientWidth"] as const;
const originals = new Map<string, PropertyDescriptor | undefined>();

beforeEach(() => {
  for (const key of stubbed) originals.set(key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key));
  Object.defineProperty(HTMLElement.prototype, "scrollLeft", {
    configurable: true,
    get(this: HTMLElement) {
      return scrollStore.get(this) ?? 0;
    },
    set(this: HTMLElement, value: number) {
      scrollStore.set(this, Number(value));
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetLeft", {
    configurable: true,
    get: () => 200,
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute("role") === "tablist" ? 300 : 80;
    },
  });
});

afterEach(() => {
  cleanup();
  for (const key of stubbed) {
    const original = originals.get(key);
    if (original) Object.defineProperty(HTMLElement.prototype, key, original);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
  }
});

describe("ModuleTabs scroll stability", () => {
  it("restores the previous scroll offset when remounted on another page", () => {
    useAuthStore.setState({ permissions: ["ALL"], role: "admin" } as never);

    const first = render(
      <MemoryRouter initialEntries={["/creation/units-categories"]}>
        <ModuleTabs type="creation" />
      </MemoryRouter>,
    );
    const strip = first.container.querySelector('[role="tablist"]') as HTMLElement;
    strip.scrollLeft = 120;
    strip.dispatchEvent(new Event("scroll", { bubbles: true }));
    first.unmount();

    const second = render(
      <MemoryRouter initialEntries={["/creation/barcode-series"]}>
        <ModuleTabs type="creation" />
      </MemoryRouter>,
    );
    const strip2 = second.container.querySelector('[role="tablist"]') as HTMLElement;
    // A fresh element starts at 0; only the saved-offset restore can make this 120.
    expect(strip2.scrollLeft).toBe(120);
  });
});
