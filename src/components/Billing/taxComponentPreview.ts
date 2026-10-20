import { round4 } from "../../utils/taxCalculation";

type Component = {
  id?: number;
  component_name?: string;
  component_code?: string | null;
  rate?: number | string | null;
  purchase_rate?: number | string | null;
  sales_rate?: number | string | null;
  ledger_id?: number | null;
  input_ledger_id?: number | null;
  output_ledger_id?: number | null;
};

// Existing ProductTable splitter, shared unchanged with reward previews.
// Sales uses output rates/ledgers; purchase uses input rates/ledgers.
export function splitComponents(taxAmt: number, taxPct: number, components: Component[], side: "purchase" | "sales") {
  if (!components || components.length === 0) return [];
  const sideRate = (component: Component) => Number(side === "purchase"
    ? component.purchase_rate ?? component.rate : component.sales_rate ?? component.rate) || 0;
  const sideLedgerId = (component: Component) => side === "purchase"
    ? component.input_ledger_id ?? component.ledger_id : component.output_ledger_id ?? component.ledger_id;
  const rateTotal = components.reduce((sum, component) => sum + sideRate(component), 0);
  let allocated = 0;
  return components.map((component, index) => {
    const componentRate = sideRate(component);
    const share = rateTotal > 0 ? componentRate / rateTotal : taxPct > 0
      ? componentRate / taxPct : 1 / components.length;
    let componentAmount: number;
    if (index === components.length - 1) componentAmount = round4(taxAmt - allocated);
    else {
      componentAmount = round4(taxAmt * share);
      allocated += componentAmount;
    }
    return {
      tax_component_id: component.id,
      component_name: component.component_name,
      component_code: component.component_code,
      component_rate: componentRate,
      component_amount: componentAmount,
      ledger_id: sideLedgerId(component),
    };
  });
}
