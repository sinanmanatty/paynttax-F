import { PERMISSIONS } from "./src/components/auth/permissions";
import { CATEGORY_PERMISSIONS, BUSINESS_CATEGORIES, type BusinessCategory } from "./src/components/auth/roleGroups";

const master = Object.values(PERMISSIONS);
const masterSet = new Set(master);
console.log("Master permission count:", master.length, "unique:", masterSet.size);

const selectAllGroups = CATEGORY_PERMISSIONS.SELECT_ALL;
const selectAllPerms = selectAllGroups.flatMap(g => g.permissions);
const selectAllSet = new Set(selectAllPerms);
console.log("SELECT_ALL permission count:", selectAllPerms.length, "unique:", selectAllSet.size);

const missingFromSelectAll = master.filter(p => !selectAllSet.has(p));
const extraInSelectAll = selectAllPerms.filter(p => !masterSet.has(p));
console.log("Missing from SELECT_ALL:", missingFromSelectAll);
console.log("Extra in SELECT_ALL (not in master):", extraInSelectAll);
console.log("Duplicates in SELECT_ALL array:", selectAllPerms.length !== selectAllSet.size);

console.log("\nBUSINESS_CATEGORIES has SELECT_ALL:", BUSINESS_CATEGORIES.some(c => c.value === "SELECT_ALL"));
console.log("BUSINESS_CATEGORIES SELECT_ALL label:", BUSINESS_CATEGORIES.find(c => c.value === "SELECT_ALL")?.label);
console.log("BUSINESS_CATEGORIES total count:", BUSINESS_CATEGORIES.length);

const categories = ["GROCERY","SUPERMARKET","HYPERMARKET","RESTAURANT","CAFE","BAKERY","WHOLESALE","PHARMACY"] as const;
for (const cat of categories) {
  const groups = CATEGORY_PERMISSIONS[cat as BusinessCategory];
  const flat = groups.flatMap(g => g.permissions);
  const hasPayment = flat.filter(p => p === PERMISSIONS.PAYMENT).length;
  const hasReceipt = flat.filter(p => p === PERMISSIONS.RECEIPT).length;
  const hasAP = flat.includes(PERMISSIONS.ACCOUNTS_PAYABLE);
  const hasAR = flat.includes(PERMISSIONS.ACCOUNTS_RECEIVABLE);
  console.log(`${cat}: PAYMENT x${hasPayment}, RECEIPT x${hasReceipt}, ACCOUNTS_PAYABLE=${hasAP}, ACCOUNTS_RECEIVABLE=${hasAR}, totalPerms=${flat.length}, uniquePerms=${new Set(flat).size}`);
}
