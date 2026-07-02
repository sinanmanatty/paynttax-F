import { BrowserRouter } from "react-router-dom";

import AppRoutes from "./routes/AppRoutes";
import { PrintModalProvider } from "./context/PrintModalContext";
import { PrintSettingsProvider } from "./context/PrintSettingsContext";
import PrintPopupForm from "./components/print/popup/PrintPopupForm";

function App() {
  return (
    <BrowserRouter>
      <PrintSettingsProvider>
        <PrintModalProvider>
          <AppRoutes />
          <PrintPopupForm />
        </PrintModalProvider>
      </PrintSettingsProvider>
    </BrowserRouter>
  );
}

export default App;