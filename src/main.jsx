import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./styles/theme.css";
import { initializeI18n } from "./i18n";

// The app restores scroll positions itself (see RouteScroll in App.jsx), so the
// browser's own restoration would only fight it on Back and Forward.
if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";

async function renderApp() {
  await initializeI18n();

  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  );
}

renderApp();
