import { describe, expect, it } from "vitest";
import { isOldTicket, orderModeStyle, ticketStage } from "./kdsTickets";

const now = new Date("2026-12-23T12:00:00Z").getTime();
const at = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

describe("orderModeStyle", () => {
  it("reads the order mode, then the type name, then the table", () => {
    expect(orderModeStyle({ kot_date: at(0), order_mode: "Takeaway", order_type_name: "Parcel" }).label).toBe("Takeaway");
    expect(orderModeStyle({ kot_date: at(0), order_type_name: "Dine In" }).label).toBe("Dine-in");
    expect(orderModeStyle({ kot_date: at(0), table_name: "T1" }).label).toBe("Dine-in");
    expect(orderModeStyle({ kot_date: at(0), order_type_name: "Catering" }).label).toBe("Catering");
    expect(orderModeStyle({ kot_date: at(0) }).label).toBe("Order");
  });
});

describe("ticketStage", () => {
  const of = (...stages: string[]) => ({ items: stages.map((line_status) => ({ line_status })) });
  it("is the furthest stage of the dishes, and on hold whatever they are", () => {
    expect(ticketStage(of("pending", "pending"))).toBe("pending");
    expect(ticketStage(of("pending", "in_progress"))).toBe("cooking");
    expect(ticketStage(of("in_progress", "completed", "pending"))).toBe("ready");
    expect(ticketStage({ ...of("completed"), is_held: true })).toBe("held");
    expect(ticketStage({ items: null })).toBe("pending");
  });
});

describe("isOldTicket", () => {
  it("is a ticket of more than 12 hours that nobody put on hold", () => {
    expect(isOldTicket({ kot_date: at(11.9) }, now)).toBe(false);
    expect(isOldTicket({ kot_date: at(12.1) }, now)).toBe(true);
    expect(isOldTicket({ kot_date: at(30), is_held: true }, now)).toBe(false);
  });
});
