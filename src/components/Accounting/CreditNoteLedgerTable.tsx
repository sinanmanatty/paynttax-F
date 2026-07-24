import AccountingNoteLedgerTable from "./AccountingNoteLedgerTable";
import type { CreditNoteLineCreate } from "../../services/billing/creditNoteService";

type Props = {
  onGetLines?: (fn: () => CreditNoteLineCreate[]) => void;
  onTotalsChange?: (totalDebit: number, totalCredit: number) => void;
};

export default function CreditNoteLedgerTable(props: Props) {
  return (
    <AccountingNoteLedgerTable<CreditNoteLineCreate>
      {...props}
      defaultDebitCredit="Credit"
    />
  );
}
