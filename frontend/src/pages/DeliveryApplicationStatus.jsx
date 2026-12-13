import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api from "../api/api";
import ThemeSelector from "../components/ThemeSelector";
import { useAuth } from "../context/AuthContext";
import "./delivery-application-status.css";

function DeliveryApplicationStatus() {
  const { currentUser, updateCurrentUser, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  if (currentUser.deliveryApprovalStatus === "APPROVED") {
    return <Navigate to="/delivery/dashboard" replace />;
  }

  const checkStatus = async () => {
    setChecking(true);
    setError("");
    try {
      const response = await api.get("/delivery/application");
      updateCurrentUser({ ...currentUser, deliveryApprovalStatus: response.data.status });
    } catch {
      setError("Could not check your application. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const signOut = () => { logoutUser(); navigate("/login", { replace: true }); };
  const rejected = currentUser.deliveryApprovalStatus === "REJECTED";
  return (
    <main className="delivery-application-page">
      <header className="delivery-application-topbar">
        <Link to="/" className="delivery-application-brand">QuickBite<span>.</span></Link>
        <ThemeSelector />
      </header>
      <section className="delivery-application-card" aria-labelledby="delivery-application-title">
        <p className="delivery-application-eyebrow">Delivery application</p>
        <h1 id="delivery-application-title">{rejected ? "Application not approved" : "Your application is under review"}</h1>
        <p>{rejected
          ? "You cannot access delivery orders or accept assignments. Contact QuickBite support if you need help."
          : "An Admin must approve your account before you can see or manage delivery orders."}</p>
        <p className="delivery-application-state">Status: {currentUser.deliveryApprovalStatus || "Review required"}</p>
        {error && <p role="alert" className="delivery-application-error">{error}</p>}
        <div className="delivery-application-actions">
          <button type="button" onClick={checkStatus} disabled={checking}>{checking ? "Checking…" : "Check status"}</button>
          <button type="button" className="delivery-application-signout" onClick={signOut}>Log out</button>
        </div>
      </section>
    </main>
  );
}

export default DeliveryApplicationStatus;
