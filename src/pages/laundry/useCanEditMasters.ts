// Garments, services, add-ons and all-branch prices and offers apply to every branch: only the company
// admin changes them (the API refuses staff). Staff holding Laundry Masters can change the price list
// and offers of their own branch only.
import { useAuthStore } from "../../store/authStore";

export function useCanEditMasters(): boolean {
  return useAuthStore((s) => s.role) === "admin";
}
