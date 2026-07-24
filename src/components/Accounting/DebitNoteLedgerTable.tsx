import AccountingNoteLedgerTable from "./AccountingNoteLedgerTable";
import type { DebitNoteLineCreate } from "../../services/inventory/debitNoteService";

type Props = {
  onGetLines?: (fn: () => DebitNoteLineCreate[]) => void;
  onTotalsChange?: (totalDebit: number, totalCredit: number) => void;
};

export default function DebitNoteLedgerTable(props: Props) {
  return (
    <AccountingNoteLedgerTable<DebitNoteLineCreate>
      {...props}
      defaultDebitCredit="Debit"
    />
  );
}
