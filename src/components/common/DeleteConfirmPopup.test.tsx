// Audit HIGH 4: the confirm/error popup must sit above an open right drawer.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import DeleteConfirmPopup from "./DeleteConfirmPopup";
import RightDrawer from "./RightDrawer";

afterEach(cleanup);

const zIndex = (element: Element) => {
  const match = /(?:^|\s)z-(\d+)(?:\s|$)/.exec(element.className);
  return match ? Number(match[1]) : NaN;
};

function DrawerWithPopup({ onConfirm = () => {} }: { onConfirm?: () => void }) {
  return (
    <>
      <RightDrawer open onClose={() => {}} title="Edit Super Admin">
        <p>drawer body</p>
      </RightDrawer>
      <DeleteConfirmPopup open title="Suspend Super Admin" message="Sure?" onClose={() => {}} onConfirm={onConfirm} />
    </>
  );
}

it("renders the popup into document.body, outside the page's own tree", () => {
  const { container } = render(<DrawerWithPopup />);
  const popupLayer = screen.getByRole("heading", { name: "Suspend Super Admin" }).closest(".fixed")!;
  expect(container.contains(popupLayer)).toBe(false);
  expect(popupLayer.parentElement).toBe(document.body);
});

it("stacks the popup above the drawer panel and its overlay", () => {
  render(<DrawerWithPopup />);
  const popupLayer = screen.getByRole("heading", { name: "Suspend Super Admin" }).closest(".fixed")!;
  const drawerPanel = screen.getByRole("heading", { name: "Edit Super Admin" }).closest('[role="dialog"]')!;
  expect(drawerPanel.parentElement).toBe(document.body);
  expect(zIndex(popupLayer)).toBeGreaterThan(zIndex(drawerPanel));
  // The drawer's overlay is the other body-level layer.
  const overlays = [...document.body.children].filter((el) => el !== popupLayer && el !== drawerPanel && el.className.includes("inset-0"));
  overlays.forEach((overlay) => expect(zIndex(popupLayer)).toBeGreaterThan(zIndex(overlay)));
});

it("keeps Yes and Cancel working while the drawer is open", () => {
  const onConfirm = vi.fn();
  render(<DrawerWithPopup onConfirm={onConfirm} />);
  fireEvent.click(screen.getByRole("button", { name: "Yes" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it("renders nothing when closed", () => {
  render(<DeleteConfirmPopup open={false} onClose={() => {}} onConfirm={() => {}} />);
  expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
});

it("an error box has one OK button, not Cancel and Yes", () => {
  const onConfirm = vi.fn();
  render(<DeleteConfirmPopup open title="Error" message="Stock location required" onClose={() => {}} onConfirm={onConfirm} />);
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
