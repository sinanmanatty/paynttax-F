// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import InfoTooltip from "./InfoTooltip";

afterEach(cleanup);

const setup = (text = "Hello tip") => {
  render(
    <div>
      <InfoTooltip label="About X" text={text} />
      <button type="button">outside</button>
    </div>,
  );
  return screen.getByRole("button", { name: "About X" });
};

describe("InfoTooltip", () => {
  it("is closed initially and has no native title", () => {
    const btn = setup();
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(btn.getAttribute("title")).toBeNull();
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });

  it("click toggles open and closed", () => {
    const btn = setup();
    fireEvent.click(btn);
    expect(screen.getByRole("tooltip").textContent).toBe("Hello tip");
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(btn.getAttribute("aria-describedby")).toBe(screen.getByRole("tooltip").id);
    fireEvent.click(btn);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("mouse hover opens and leave closes; touch hover does not", () => {
    const btn = setup();
    fireEvent.pointerEnter(btn, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerLeave(btn, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerEnter(btn, { pointerType: "touch" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("click while hovered pins it open past pointer leave", () => {
    const btn = setup();
    fireEvent.pointerEnter(btn, { pointerType: "mouse" });
    fireEvent.click(btn);
    fireEvent.pointerLeave(btn, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip")).toBeTruthy();
  });

  it("Escape closes", () => {
    const btn = setup();
    fireEvent.click(btn);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("pointer down outside closes; inside does not", () => {
    const btn = setup();
    fireEvent.click(btn);
    fireEvent.pointerDown(screen.getByRole("tooltip"));
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: "outside" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("focus leaving closes a pinned tooltip", () => {
    const btn = setup();
    fireEvent.click(btn);
    fireEvent.blur(btn, { relatedTarget: screen.getByRole("button", { name: "outside" }) });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("text follows the prop", () => {
    const { rerender } = render(<InfoTooltip label="About Y" text="A" />);
    const btn = screen.getByRole("button", { name: "About Y" });
    fireEvent.click(btn);
    expect(screen.getByRole("tooltip").textContent).toBe("A");
    rerender(<InfoTooltip label="About Y" text="B" />);
    expect(screen.getByRole("tooltip").textContent).toBe("B");
  });
});
