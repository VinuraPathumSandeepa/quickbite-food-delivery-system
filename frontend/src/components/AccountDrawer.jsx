import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";
import ProfileAvatar from "./ProfileAvatar";
import ThemeSelector from "./ThemeSelector";

export default function AccountDrawer({ open, onClose, triggerRef }) {
  const { currentUser, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState("menu");
  const drawerRef = useRef(null);
  const closeRef = useRef(null);
  const close = useCallback(() => { setView("menu"); onClose(); }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); close(); return; }
      if (event.key !== "Tab") return;
      const focusable = [...drawerRef.current.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])')];
      if (!focusable.length) return;
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      (trigger?.isConnected ? trigger : previousFocus)?.focus?.();
    };
  }, [open, close, triggerRef]);

  if (!open || !currentUser || currentUser.role !== "CUSTOMER") return null;
  const openNotifications = () => {
    close();
    window.setTimeout(() => window.dispatchEvent(new Event("quickbite:open-notifications")), 0);
  };
  const logout = () => { close(); logoutUser(); navigate("/login", { replace: true }); };

  return createPortal(<div className="account-drawer-layer">
    <button type="button" className="account-drawer-overlay" onClick={close} aria-label="Close account menu" tabIndex={-1} />
    <aside className="account-drawer" role="dialog" aria-modal="true" aria-label="Account menu" ref={drawerRef}>
      <div className="account-drawer-top">
        {view === "settings" ? <button type="button" className="account-back" onClick={() => setView("menu")}>← Account</button> : <span className="account-drawer-kicker">YOUR ACCOUNT</span>}
        <button type="button" className="account-drawer-close" onClick={close} ref={closeRef} aria-label="Close account menu"><Icon name="close" size={20} /></button>
      </div>
      {view === "menu" ? <>
        <div className="account-drawer-identity">
          <ProfileAvatar name={currentUser.fullName} className="account-drawer-avatar" />
          <div><strong>{currentUser.fullName}</strong><span>{currentUser.email}</span><small>Customer</small></div>
        </div>
        <nav className="account-drawer-links" aria-label="Account navigation">
          <Link to="/profile" onClick={close}><Icon name="user" /> My Profile</Link>
          <Link to="/customer/orders" onClick={close}><Icon name="orders" /> My Orders</Link>
          <button type="button" onClick={openNotifications}><Icon name="bell" /> Notifications</button>
          <button type="button" onClick={() => setView("settings")}><Icon name="settings" /> Settings</button>
        </nav>
        <button type="button" className="account-drawer-logout" onClick={logout}><Icon name="logout" /> Logout</button>
      </> : <div className="account-settings">
        <h2>Settings</h2>
        <p>Appearance</p>
        <ThemeSelector />
      </div>}
    </aside>
  </div>, document.body);
}
