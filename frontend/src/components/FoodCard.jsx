import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { useAuth } from "../context/AuthContext";
import { foodImageSource, handleFoodImageError } from "../utils/foodImage";
import DialogShell from "./DialogShell";
import { safeCustomerMessage } from "../utils/validation";

function FoodCard({ food }) {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const rating = Number(food.rating);
  const preparationMinutes = Number(food.preparationTimeMinutes);
  const hasRating = food.rating != null && Number.isFinite(rating) && rating > 0;
  const hasPreparationTime = food.preparationTimeMinutes != null && Number.isFinite(preparationMinutes) && preparationMinutes > 0;
  const imageFocusClass = /\bburger\b/i.test(food.name)
    ? "food-image-wrap-burger"
    : /\b(koththu|kottu)\b/i.test(food.name)
      ? "food-image-wrap-kottu"
      : "";

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (toastData, autoClose = true) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    setToast(toastData);

    if (autoClose) {
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 3500);
    }
  };

  const addToCart = async () => {
    if (!currentUser) {
      setShowLoginPrompt(true);
      return;
    }

    if (currentUser.role !== "CUSTOMER") {
      showToast(
        {
          type: "error",
          title: "Customer Only",
          message: "Only customers can add food items to the cart.",
        },
        false
      );
      return;
    }

    try {
      await api.post(`/cart/${currentUser.id}/add`, {
        foodItemId: food.id,
        quantity: 1,
      });
      window.dispatchEvent(new Event("quickbite:cart-changed"));

      showToast({
        type: "success",
        title: "Added to Cart",
        message: `${food.name} was added to your cart successfully.`,
      });
    } catch (error) {
      showToast(
        {
          type: "error",
          title: "Cart Error",
          message: safeCustomerMessage(error, "Couldn't add this item. Please try again."),
        },
        false
      );
    }
  };

  return (
    <>
      <div className="food-card">
        <div className={`food-image-wrap ${imageFocusClass}`}>
          <img
            src={foodImageSource(food.imageUrl)}
            alt={food.name}
            className="food-image"
            onError={handleFoodImageError}
            decoding="async"
          />
        </div>

        <div className="food-info">
          <p className="food-price">Rs. {Number(food.price).toFixed(2)}</p>
          <h3>{food.name}</h3>

          <p className="food-description">
            {food.description || "Restaurant recommended meal"}
          </p>

          {(hasRating || hasPreparationTime) && (
            <div className="food-meta">
              {hasRating && <span>⭐ {rating}</span>}
              {hasPreparationTime && <span>{preparationMinutes} mins</span>}
            </div>
          )}

          <button type="button" className="small-order-btn" onClick={addToCart}>Add to Cart</button>
        </div>
      </div>

      {showLoginPrompt && (
        <DialogShell className="login-prompt-overlay" titleId={`login-required-${food.id}`} onClose={() => setShowLoginPrompt(false)}>
          <div className="login-prompt-card">
            <button
              className="login-prompt-close"
              aria-label="Close login prompt"
              onClick={() => setShowLoginPrompt(false)}
            >
              ✕
            </button>

            <div className="login-prompt-icon">🛒</div>

            <h2 id={`login-required-${food.id}`}>Login Required</h2>

            <p>
              Please login or create an account to add food items to your cart
              and place an order.
            </p>

            <div className="login-prompt-actions">
              <button className="solid-btn" onClick={() => navigate("/login")}>
                Login
              </button>

              <button
                className="outline-btn"
                onClick={() => navigate("/register")}
              >
                Create Account
              </button>
            </div>
          </div>
        </DialogShell>
      )}

      {toast && (
        <div className={`cart-toast ${toast.type === "success" ? "cart-toast-success" : "cart-toast-error"}`} role={toast.type === "error" ? "alert" : "status"}>
          <button className="cart-toast-close" aria-label="Dismiss notification" onClick={() => setToast(null)}>
            ✕
          </button>

          <div className="cart-toast-icon">
            {toast.type === "success" ? "✅" : "⚠️"}
          </div>

          <div className="cart-toast-content">
            <h3>{toast.title}</h3>
            <p>{toast.message}</p>

            {toast.type === "success" && (
              <div className="cart-toast-actions">
                <button onClick={() => setToast(null)}>Continue Shopping</button>

                <button
                  className="cart-toast-primary-btn"
                  onClick={() => navigate("/customer/cart")}
                >
                  View Cart
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default FoodCard;
