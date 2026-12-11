import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/api";
import Icon from "./Icon";
import NotificationBell from "./NotificationBell";
import ThemeSelector from "./ThemeSelector";
import ProfileAvatar from "./ProfileAvatar";
import AccountDrawer from "./AccountDrawer";

const linksByRole = {
  guest: [{ path: "/", label: "Home", icon: "home" }, { path: "/menu", label: "Menu", icon: "menu" }, { path: "/login", label: "Login", icon: "login", mobileOnly: true }, { path: "/register", label: "Join", icon: "plus", mobileOnly: true }],
  CUSTOMER: [{ path: "/", label: "Home", icon: "home" }, { path: "/menu", label: "Menu", icon: "menu" }, { path: "/customer/cart", label: "Cart", icon: "cart" }, { path: "/customer/orders", label: "Orders", icon: "orders", mobileOnly: true }, { path: "/profile", label: "Profile", icon: "user", mobileOnly: true }],
  ADMIN: [{ path: "/", label: "Home", icon: "home" }, { path: "/menu", label: "Menu", icon: "menu" }, { path: "/admin/dashboard", label: "Admin Panel", icon: "dashboard" }, { path: "/profile", label: "Profile", icon: "user", mobileOnly: true }],
  DELIVERY: [{ path: "/delivery/dashboard", label: "Dashboard", icon: "dashboard" }, { path: "/delivery/assigned-orders", label: "Assigned", icon: "delivery" }, { path: "/delivery/completed-orders", label: "Completed", icon: "check" }, { path: "/profile", label: "Profile", icon: "user", mobileOnly: true }],
};

function Navbar() {
  const { currentUser, logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [cartCount, setCartCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuRef = useRef(null);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const links = linksByRole[currentUser?.role || "guest"] || linksByRole.guest;


  useEffect(() => {
    if (currentUser?.role !== "CUSTOMER") return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const response = await api.get(`/cart/${currentUser.id}`);
        if (active) setCartCount(Array.isArray(response.data) ? response.data.reduce((total, item) => total + Number(item.quantity || 0), 0) : 0);
      } catch { if (active) setCartCount(0); }
    };
    void refresh();
    window.addEventListener("quickbite:cart-changed", refresh);
    return () => { active = false; window.removeEventListener("quickbite:cart-changed", refresh); };
  }, [currentUser?.id, currentUser?.role, location.pathname]);

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  return (
    <header className="navbar">
      <Link to="/" className="brand" aria-label="QuickBite home">
        <span className="brand-icon"><Icon name="menu" size={23} /></span>
        <span>QuickBite<span className="brand-period">.</span></span>
      </Link>

      <nav className="nav-links" aria-label="Main navigation">
        {links.map((link) => (
          <NavLink key={link.path} to={link.path} end={link.path === "/"} className={({ isActive }) => `nav-link${isActive ? " active-nav-link" : ""}${link.mobileOnly ? " mobile-only-nav-link" : ""}`}>
            <Icon name={link.icon} size={20} className="nav-link-icon" />
            <span>{link.label}{link.icon === "cart" && cartCount > 0 && <span className="nav-cart-count" aria-label={`${cartCount} items in cart`}>{cartCount > 99 ? "99+" : cartCount}</span>}</span>
          </NavLink>
        ))}
      </nav>

      <div className="nav-actions">
        {!currentUser && <span className="nav-divider" aria-hidden="true" />}
        {currentUser?.role !== "CUSTOMER" && <ThemeSelector />}
        {currentUser ? (
          <>
            {currentUser.role === "CUSTOMER" && <NotificationBell />}
            <button type="button" className="user-profile-chip" onClick={() => navigate("/profile")} aria-label={`View profile for ${currentUser.fullName}`}>
              <ProfileAvatar name={currentUser.fullName} className="profile-avatar" />
              <span className="profile-text"><strong>{currentUser.fullName}</strong><span>{currentUser.role === "DELIVERY" ? "Delivery Person" : currentUser.role === "ADMIN" ? "Admin" : "Customer"}</span></span>
            </button>
            {currentUser.role === "CUSTOMER" && <button type="button" className="account-menu-trigger" aria-label="Open account menu" aria-expanded={drawerOpen} aria-haspopup="dialog" ref={menuRef} onClick={() => setDrawerOpen(true)}><Icon name="bars" size={20} /></button>}
            {currentUser.role !== "CUSTOMER" && <button type="button" className="solid-btn nav-logout" onClick={handleLogout}>Logout</button>}
          </>
        ) : (
          <>
            <Link to="/register" className="outline-btn nav-register">Create Account</Link>
            <Link to="/login" className="solid-btn nav-login">Login</Link>
          </>
        )}
      </div>
      {currentUser?.role === "CUSTOMER" && <AccountDrawer open={drawerOpen} onClose={closeDrawer} triggerRef={menuRef} />}
    </header>
  );
}

export default Navbar;
