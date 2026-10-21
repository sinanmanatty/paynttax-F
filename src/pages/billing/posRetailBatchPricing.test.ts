import { describe, expect, it } from "vitest";
import { resolveBatchPrice } from "../../utils/batchPricing";
import { calcPreviewSalesLine } from "../../utils/marginPreview";

describe("POS Retail Batch Selling Price Integration", () => {
  const product = {
    id: 42,
    name: "Sunflower Oil 1L",
    product_name: "Sunflower Oil 1L",
    product_code: "SFO-01",
    price: 130, // Catalog default price
    selling_price_exc_tax: 130,
    selling_price_inc_tax: 136.5,
    min_selling_rate: 120,
    max_selling_rate: 180,
    tax_pct: 5,
    unit: "Bottle",
  };

  const batchOld = {
    id: 1001,
    batch_no: "BATCH-OLD",
    purchase_cost: 100,
    tax_excl_rate: 140, // Batch-configured price 140
    tax_incl_rate: 147,
    msp: 125,
    expiry_date: "2026-12-31",
  };

  const batchNew = {
    id: 1002,
    batch_no: "BATCH-NEW",
    purchase_cost: 120,
    tax_excl_rate: 160, // Batch-configured price 160
    tax_incl_rate: 168,
    msp: 145,
    expiry_date: "2027-06-30",
  };

  const makeLineKey = (productId: number, batchId?: number) =>
    batchId ? `${productId}::b_${batchId}` : `${productId}::none`;

  const simulateAddToCart = (
    cart: any[],
    prod: any,
    batch?: any,
    taxMode: "exclusive" | "inclusive" = "exclusive",
  ) => {
    const pricing = resolveBatchPrice(batch, prod, taxMode);
    const lineKey = makeLineKey(prod.id, batch?.id ?? batch?.batch_id);
    const exist = cart.find((item) => item.line_key === lineKey);

    if (exist) {
      return cart.map((item) =>
        item.line_key === lineKey ? { ...item, qty: item.qty + 1 } : item,
      );
    }

    return [
      ...cart,
      {
        ...prod,
        qty: 1,
        price: pricing.price,
        rate: pricing.rate,
        batch_id: batch?.id ?? batch?.batch_id,
        batch_no: batch?.batch_no,
        batch_cost: Number(batch?.purchase_cost) || 0,
        batch_tax_excl_rate: batch?.tax_excl_rate,
        batch_tax_incl_rate: batch?.tax_incl_rate,
        batch_msp: pricing.effectiveMsp,
        expiry_date: batch?.expiry_date ?? null,
        line_key: lineKey,
      },
    ];
  };

  const mapCartToInvoiceItems = (cart: any[]) =>
    cart.map((item) => ({
      product_id: Number(item.id),
      product_name: item.product_name,
      product_code: item.product_code,
      qty: Number(item.qty || 0),
      unit: item.unit || "Nos",
      rate: Number(item.price || item.rate || 0),
      tax_pct: Number(item.tax_pct || 0),
      batch_id: item.batch_id ? Number(item.batch_id) : undefined,
    }));

  it("1. Normal product selection without batch uses catalog price (130)", () => {
    const cart = simulateAddToCart([], product, undefined);
    expect(cart).toHaveLength(1);
    expect(cart[0].line_key).toBe("42::none");
    expect(cart[0].price).toBe(130);
    expect(cart[0].rate).toBe(130);

    const invoiceItems = mapCartToInvoiceItems(cart);
    expect(invoiceItems[0].rate).toBe(130);
    expect(invoiceItems[0].batch_id).toBeUndefined();
  });

  it("2. Manual batch picker selection applies selected batch rate (140 for OLD, 160 for NEW)", () => {
    // Cashier chooses BATCH-OLD
    let cart = simulateAddToCart([], product, batchOld);
    expect(cart[0].line_key).toBe("42::b_1001");
    expect(cart[0].price).toBe(140);
    expect(cart[0].rate).toBe(140);

    // Cashier also chooses BATCH-NEW -> must form a distinct line, NOT overwrite
    cart = simulateAddToCart(cart, product, batchNew);
    expect(cart).toHaveLength(2);
    expect(cart[1].line_key).toBe("42::b_1002");
    expect(cart[1].price).toBe(160);
    expect(cart[1].rate).toBe(160);

    // Verify invoice items reflect distinct batch rates
    const invoiceItems = mapCartToInvoiceItems(cart);
    expect(invoiceItems[0].batch_id).toBe(1001);
    expect(invoiceItems[0].rate).toBe(140);
    expect(invoiceItems[1].batch_id).toBe(1002);
    expect(invoiceItems[1].rate).toBe(160);
  });

  it("3. Barcode scan lookup with batch-barcode applies the exact scanned batch rate", () => {
    const barcodeScanResponse = {
      batch_id: 1002,
      product_id: 42,
      batch_no: "BATCH-NEW",
      purchase_cost: 120,
      tax_excl_rate: 160,
      tax_incl_rate: 168,
      msp: 145,
      expiry_date: "2027-06-30",
    };

    const cart = simulateAddToCart([], product, barcodeScanResponse);
    expect(cart).toHaveLength(1);
    expect(cart[0].line_key).toBe("42::b_1002");
    expect(cart[0].price).toBe(160);
    expect(cart[0].rate).toBe(160);
    expect(cart[0].batch_id).toBe(1002);

    const invoiceItems = mapCartToInvoiceItems(cart);
    expect(invoiceItems[0].rate).toBe(160);
  });

  it("4. Line separation by batch preserves independent quantities and subtotal calculations", () => {
    let cart = simulateAddToCart([], product, batchOld);
    cart = simulateAddToCart(cart, product, batchOld); // Inc qty of batchOld to 2
    cart = simulateAddToCart(cart, product, batchNew); // Qty of batchNew is 1

    expect(cart).toHaveLength(2);
    expect(cart[0].qty).toBe(2);
    expect(cart[0].price).toBe(140);
    expect(cart[1].qty).toBe(1);
    expect(cart[1].price).toBe(160);

    // Subtotal and tax preview
    // Line 1: 2 * 140 = 280, 5% tax = 14 -> total = 294
    const line1Calc = calcPreviewSalesLine({ ...cart[0], rate: cart[0].price }, "exclusive");
    expect(line1Calc.amount).toBe(280);
    expect(line1Calc.tax_amt).toBe(14);
    expect(line1Calc.total).toBe(294);

    // Line 2: 1 * 160 = 160, 5% tax = 8 -> total = 168
    const line2Calc = calcPreviewSalesLine({ ...cart[1], rate: cart[1].price }, "exclusive");
    expect(line2Calc.amount).toBe(160);
    expect(line2Calc.tax_amt).toBe(8);
    expect(line2Calc.total).toBe(168);

    // Grand total: 294 + 168 = 462
    const grandTotal = line1Calc.total + line2Calc.total;
    expect(grandTotal).toBe(462);
  });
});
