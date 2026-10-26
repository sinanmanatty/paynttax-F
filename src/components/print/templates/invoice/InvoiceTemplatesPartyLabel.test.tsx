import { describe, expect, it, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import ClassicTemplate from "./ClassicTemplate";
import ModernTemplate from "./ModernTemplate";
import CompactTemplate from "./CompactTemplate";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

afterEach(cleanup);

const baseProps: Partial<InvoiceTemplateProps> = {
  companyName: "Acme Retail",
  companyAddress: "1 Main St",
  companyPhone: "000",
  trn: "TESTREG123",
  items: [],
  subtotal: 100,
  taxAmount: 10,
  discount: 0,
  total: 110,
};

describe("A4 Templates party label resolution", () => {
  describe("ClassicTemplate", () => {
    it("displays Supplier when partyLabel is Supplier", () => {
      const { getByText, queryByText } = render(
        <ClassicTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      expect(getByText("Supplier")).toBeTruthy();
      expect(queryByText("Bill To")).toBeNull();
    });

    it("displays Bill To when partyLabel is omitted or Customer", () => {
      const r1 = render(<ClassicTemplate {...baseProps} customerName="John Doe" />);
      expect(r1.getByText("Bill To")).toBeTruthy();
      expect(r1.queryByText("Supplier")).toBeNull();
      r1.unmount();

      const r2 = render(
        <ClassicTemplate {...baseProps} customerName="John Doe" partyLabel="Customer" />
      );
      expect(r2.getByText("Bill To")).toBeTruthy();
      expect(r2.queryByText("Supplier")).toBeNull();
      r2.unmount();
    });

    it("displays Supplier Signature and Authorized Signature on Purchase documents", () => {
      const { getByText, queryByText } = render(
        <ClassicTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      // Left signature must be Supplier Signature
      expect(getByText("Supplier Signature")).toBeTruthy();
      // Right signature must be Authorized Signature
      expect(getByText("Authorized Signature")).toBeTruthy();
      // Customer Signature must never exist on purchase documents
      expect(queryByText("Customer Signature")).toBeNull();
    });

    it("displays Customer Signature and Authorized Signature on Sales documents", () => {
      const r1 = render(<ClassicTemplate {...baseProps} customerName="John Doe" />);
      expect(r1.getByText("Customer Signature")).toBeTruthy();
      expect(r1.getByText("Authorized Signature")).toBeTruthy();
      expect(r1.queryByText("Supplier Signature")).toBeNull();
      r1.unmount();

      const r2 = render(
        <ClassicTemplate {...baseProps} customerName="John Doe" partyLabel="Customer" />
      );
      expect(r2.getByText("Customer Signature")).toBeTruthy();
      expect(r2.getByText("Authorized Signature")).toBeTruthy();
      expect(r2.queryByText("Supplier Signature")).toBeNull();
      r2.unmount();
    });
  });

  describe("ModernTemplate", () => {
    it("displays Supplier header when partyLabel is Supplier", () => {
      const { getByText, queryByText } = render(
        <ModernTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      expect(getByText("Supplier")).toBeTruthy();
      expect(queryByText("Bill To")).toBeNull();
    });

    it("displays Bill To header when partyLabel is omitted or Customer", () => {
      const r1 = render(<ModernTemplate {...baseProps} customerName="John Doe" />);
      expect(r1.getByText("Bill To")).toBeTruthy();
      expect(r1.queryByText("Supplier")).toBeNull();
      r1.unmount();

      const r2 = render(
        <ModernTemplate {...baseProps} customerName="John Doe" partyLabel="Customer" />
      );
      expect(r2.getByText("Bill To")).toBeTruthy();
      expect(r2.queryByText("Supplier")).toBeNull();
      r2.unmount();
    });

    it("does not have Customer Signature footer on purchase or sales documents", () => {
      const { queryByText } = render(
        <ModernTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      expect(queryByText("Customer Signature")).toBeNull();
      expect(queryByText("Supplier Signature")).toBeNull();
    });
  });

  describe("CompactTemplate", () => {
    it("displays Supplier label when partyLabel is Supplier", () => {
      const { getByText, queryByText } = render(
        <CompactTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      expect(getByText("Supplier:")).toBeTruthy();
      expect(queryByText("Customer:")).toBeNull();
    });

    it("displays Customer label when partyLabel is omitted or Customer", () => {
      const r1 = render(<CompactTemplate {...baseProps} customerName="John Doe" />);
      expect(r1.getByText("Customer:")).toBeTruthy();
      expect(r1.queryByText("Supplier:")).toBeNull();
      r1.unmount();

      const r2 = render(
        <CompactTemplate {...baseProps} customerName="John Doe" partyLabel="Customer" />
      );
      expect(r2.getByText("Customer:")).toBeTruthy();
      expect(r2.queryByText("Supplier:")).toBeNull();
      r2.unmount();
    });

    it("does not have Customer Signature footer on purchase or sales documents", () => {
      const { queryByText } = render(
        <CompactTemplate {...baseProps} customerName="Acme Supplies" partyLabel="Supplier" />
      );
      expect(queryByText("Customer Signature")).toBeNull();
      expect(queryByText("Supplier Signature")).toBeNull();
    });
  });
});
