import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import "./index.css";
import "./modern.css";
import "./menu.css";
import "./order-flow.css";
import "./feedback.css";
import "./login.css";
import "./theme.css";
import "./profile-image.css";
import "./account.css";
import "./auth-refinement.css";
import "./food-card.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
