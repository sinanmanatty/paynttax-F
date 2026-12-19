import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { RestaurantOrderRows } from "./restaurantBillBlocks";

afterEach(cleanup);

describe("A4 restaurant order rows", () => {
  it("online: platform and platform order id", () => {
    const { container } = render(
      <RestaurantOrderRows orderTypeLabel="Online" platformName="Zomato" platformOrderId="Z-9" />,
    );
    expect(container.textContent).toContain("Platform: Zomato");
    expect(container.textContent).toContain("Platform Order ID: Z-9");
  });
  it("delivery: rider and cash on delivery", () => {
    const { container } = render(
      <RestaurantOrderRows orderTypeLabel="Delivery" driverName="Ravi" isCod />,
    );
    expect(container.textContent).toContain("Rider: Ravi");
    expect(container.textContent).toContain("Payment: Cash on delivery");
  });
  it("retail: nothing", () => {
    const { container } = render(<RestaurantOrderRows platformName="Zomato" />);
    expect(container.textContent).toBe("");
  });
});
