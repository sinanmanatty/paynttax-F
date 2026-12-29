import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KdsMenu from "./KdsMenu";

const at = (right: number) =>
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ right } as DOMRect);

const panel = () => {
  render(<KdsMenu label="Sold out (1)" open onOpenChange={() => {}}>Veg Fried Rice</KdsMenu>);
  return screen.getByText("Veg Fried Rice");
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("KdsMenu", () => {
  it("hangs from the right edge of its button when there is room", () => {
    at(1400);
    expect(panel().style.right).toBe("0px");
  });

  it("moves right when the button is near the left edge, so that the names are on the screen", () => {
    at(193); // the bar has wrapped: 320 wide, it would start 127 left of the screen
    expect(panel().style.right).toBe("-135px");
  });
});
