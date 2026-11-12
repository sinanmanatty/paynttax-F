/**
 * Which branch issued the document being printed:
 * - a number: that branch (saved documents carry their own branch_id);
 * - "current": the branch the document is being created in (unsaved drafts);
 * - null / undefined: company letterhead only (documents saved before branches existed,
 *   and documents that have no branch, e.g. accounting vouchers).
 */
export type PrintBranch = number | "current" | null | undefined;

/** Branch to print for a document object: its own branch_id when it has one; a saved document
 *  without a branch (created before branches existed) prints the company letterhead; an unsaved
 *  document prints the branch it is being created in (or `unsaved` when given). */
export function printBranchOf(doc: unknown, unsaved: PrintBranch = "current"): PrintBranch {
  if (!doc || typeof doc !== "object") return unsaved;
  const { branch_id: branchId, id } = doc as { branch_id?: unknown; id?: unknown };
  if (typeof branchId === "number") return branchId;
  return id != null && id !== "" ? null : unsaved;
}
