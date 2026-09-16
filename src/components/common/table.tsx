interface TableProps {
  columns: string[];
  data: any[];
}

// Table-to-Card: standard <table> at md+ (unchanged from before), a
// stacked-card list below md. Both markups render simultaneously (one
// hidden via CSS per breakpoint, not conditionally mounted) so there's
// no layout-measuring JS and no flash of the wrong variant on resize --
// the browser just switches which one is display:none.
//
// NOTE (2026-09-09): as of this commit nothing in the codebase imports
// this component -- grepped, zero callers. The table actually rendered
// on Admin/Superadmin dashboards is components/Dashboard/DashboardTable.tsx,
// a separate hand-rolled table with its own column/status-coloring logic
// that this component has no relationship to. Fixing this file alone
// does not make any real screen mobile-friendly; DashboardTable.tsx (and
// any other ad-hoc <table> in the admin surfaces) needs the same
// treatment applied directly, since none of them use this primitive.
const Table = ({ columns, data }: TableProps) => {
  return (
    <>
      {/* Desktop / tablet: standard table, unchanged */}
      <table className="hidden w-full border md:table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col} className="border p-2 text-left">
                {col}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              {columns.map((col) => (
                <td key={col} className="border p-2">
                  {row[col]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile: stacked cards, one per row. Real <table>/<tr>/<td>
          elements are kept (not divs) so screen readers and any table-
          aware tooling still see tabular semantics -- only the visual
          layout changes via CSS (flex-col rows, thead hidden). data-label
          + before:content-[attr(data-label)] paints the column name
          inline per cell without duplicating the label in JS/markup. */}
      <table className="block w-full md:hidden">
        <thead className="hidden">
          <tr>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>

        <tbody className="flex flex-col gap-3">
          {data.map((row, i) => (
            <tr
              key={i}
              className="flex flex-col rounded-lg border border-gray-200 bg-white p-3 shadow-sm"
            >
              {columns.map((col) => (
                <td
                  key={col}
                  data-label={col}
                  className="flex items-center justify-between gap-3 border-b border-gray-100 py-1.5 text-sm last:border-b-0 before:font-semibold before:text-gray-500 before:content-[attr(data-label)]"
                >
                  {row[col]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

export default Table;
