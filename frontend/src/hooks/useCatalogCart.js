import { useEffect, useState } from "react";
import api from "../api/api";
import { useAuth } from "../context/AuthContext";

export default function useCatalogCart() {
  const { currentUser } = useAuth();
  const customerId = currentUser?.role === "CUSTOMER" ? currentUser.id : null;
  const [snapshot, setSnapshot] = useState({ customerId: null, items: [] });

  useEffect(() => {
    if (!customerId) return undefined;
    let active = true;
    let requestId = 0;
    const reload = () => {
      const id = ++requestId;
      api.get(`/cart/${customerId}`)
        .then((response) => {
          if (active && id === requestId) setSnapshot({ customerId, items: Array.isArray(response.data) ? response.data : [] });
        })
        .catch(() => {
          if (active && id === requestId) setSnapshot({ customerId, items: [] });
        });
    };
    reload();
    window.addEventListener("quickbite:cart-changed", reload);
    return () => {
      active = false;
      window.removeEventListener("quickbite:cart-changed", reload);
    };
  }, [customerId]);

  return snapshot.customerId === customerId ? snapshot.items : [];
}
