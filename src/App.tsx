import { Fragment, type ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import AppRoutes from "./routes/AppRoutes";
import { PrintModalProvider } from "./context/PrintModalContext";
import { PrintSettingsProvider } from "./context/PrintSettingsContext";
import PrintPopupForm from "./components/print/popup/PrintPopupForm";
import OfflineBar from "./components/common/OfflineBar";
import { useTenantCurrency } from "./utils/tenantCurrencyLoader";

// Screens read the company currency while rendering; the key redraws them once it is known.
function CurrencyBoundary({ children }: { children: ReactNode }) {
  const code = useTenantCurrency();
  return <Fragment key={code}>{children}</Fragment>;
}

function App() {
  return (
    <BrowserRouter>
      <PrintSettingsProvider>
        <PrintModalProvider>
          <CurrencyBoundary>
            <AppRoutes />
          </CurrencyBoundary>
          <PrintPopupForm />
          <Toaster position="top-right" />
          <OfflineBar />
        </PrintModalProvider>
      </PrintSettingsProvider>
    </BrowserRouter>
  );
}

export default App;
