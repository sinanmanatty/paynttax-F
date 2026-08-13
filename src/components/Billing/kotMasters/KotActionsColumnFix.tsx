// KOT master list pages (Table, Chair, Floor, Section, Kitchen, Order Type,
// Preparation Message) have few/narrow data columns, so NormalTable's
// Actions column (no explicit width) stretches to fill leftover space.
// Scoped fix, KOT master pages only — NormalTable and CreationListPage
// (shared by every other master page) are left untouched.
export default function KotActionsColumnFix() {
  return (
    <style>{`
      .kot-master-page th:last-child,
      .kot-master-page td:last-child {
        width: 1px;
        white-space: nowrap;
      }
    `}</style>
  );
}
