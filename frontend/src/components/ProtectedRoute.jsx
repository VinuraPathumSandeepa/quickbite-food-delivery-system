import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./LoadingSpinner";

function ProtectedRoute({ children, allowedRoles, allowPendingDelivery = false }) {
  const { currentUser, authReady } = useAuth();

  if (!authReady) return <LoadingSpinner text="Checking session..." />;

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to="/" replace />;
  }

  if (!allowPendingDelivery && allowedRoles?.length === 1 && allowedRoles[0] === "DELIVERY" &&
      currentUser.deliveryApprovalStatus !== undefined && currentUser.deliveryApprovalStatus !== "APPROVED") {
    return <Navigate to="/delivery/application" replace />;
  }

  return children;
}

export default ProtectedRoute;
