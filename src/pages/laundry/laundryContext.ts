import { createContext } from "react";

// Inside the POS workspace the pages render without the ERP shell (no Layout, breadcrumb or tabs).
export const LaundryEmbedContext = createContext(false);
