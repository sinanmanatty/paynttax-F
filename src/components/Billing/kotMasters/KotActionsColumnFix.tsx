// KOT master list pages (Table, Chair, Floor, Section, Kitchen, Order Type,
// Preparation Message) have few/narrow data columns, so NormalTable's
// Actions column (no explicit width) stretches to fill leftover space.
// Scoped fix, KOT master pages only — NormalTable and CreationListPage
// (shared by every other master page) are left untouched.
// Still shrink-to-fit (width: 1px + nowrap), not fill — just roomier
// padding around the print/edit/delete icons than the default .td/.th
// px-3 (12px), so the cluster isn't pressed right up against the row edge.
export default function KotActionsColumnFix() {
  return (
    <style>{`
      .kot-master-page th:last-child,
      .kot-master-page td:last-child {
        width: 1px;
        white-space: nowrap;
        padding-left: 1.5rem;
        padding-right: 1.5rem;
      }
    `}</style>
  );
}
