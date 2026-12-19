/** Product line printed at the very bottom of every built-in thermal layout,
 *  also when the shop hides its own footer text. */
export default function PoweredBy() {
  return (
    <div data-thermal-part="powered-by" className="mt-1.5 text-center" style={{ fontSize: "0.85em" }}>
      Powered by PAYNTTAX ERP
    </div>
  );
}
