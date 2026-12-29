// The payment modes and banks the payment screen lists, kept for offline work (2026-12-25): without the server a
// sale can still be paid by cash, UPI, card or bank, the cashier confirming the money on the shop's own QR or card
// machine. Only credit needs the server (a customer's limit and balance cannot be checked offline).
import { getBanks } from "../services/creations/bankService";
import { getPaymentModeLedgers } from "../services/creations/ledgerService";
import { withOfflineCopy } from "./offlineCopy";

export const loadPaymentModeLedgers = () => withOfflineCopy("payment-mode-ledgers", () => getPaymentModeLedgers());
export const loadBanks = () => withOfflineCopy("banks", () => getBanks());
