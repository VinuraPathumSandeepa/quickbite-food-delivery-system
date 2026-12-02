import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";
import { getLandingPath } from "../context/session";
import {
  getBackendFieldErrors,
  safeCustomerMessage,
  validateLoginForm,
} from "../utils/validation";

function Login() {
  const { currentUser, authReady, loginUser } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const videoRef = useRef(null);
  const [commercialEnabled, setCommercialEnabled] = useState(false);
  const [commercialPlaying, setCommercialPlaying] = useState(false);
  const [commercialFailed, setCommercialFailed] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 980px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const updateAutoplay = () => {
      const allowed = !mobile.matches && !reducedMotion.matches && !connection?.saveData;
      if (allowed) setCommercialEnabled(true);
      setCommercialPlaying(allowed);
    };

    updateAutoplay();
    mobile.addEventListener("change", updateAutoplay);
    reducedMotion.addEventListener("change", updateAutoplay);
    connection?.addEventListener?.("change", updateAutoplay);
    return () => {
      mobile.removeEventListener("change", updateAutoplay);
      reducedMotion.removeEventListener("change", updateAutoplay);
      connection?.removeEventListener?.("change", updateAutoplay);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!commercialEnabled || !video || commercialFailed) return;
    if (commercialPlaying) {
      video.play().catch(() => setCommercialPlaying(false));
    } else {
      video.pause();
    }
  }, [commercialEnabled, commercialPlaying, commercialFailed]);

  const toggleCommercial = () => {
    if (commercialFailed) return;
    if (!commercialEnabled) setCommercialEnabled(true);
    setCommercialPlaying((playing) => !playing);
  };

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));

    setErrors((previous) => ({
      ...previous,
      [e.target.name]: "",
    }));

    setErrorMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErrorMessage("");

    const validationErrors = validateLoginForm(formData);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      setLoggingIn(true);

      const user = await loginUser(formData.email, formData.password);

      navigate(getLandingPath(user.role), { replace: true });
    } catch (error) {
      const backendErrors = getBackendFieldErrors(error);

      if (Object.keys(backendErrors).length > 0) {
        setErrors(backendErrors);
      } else {
        setErrorMessage(
          safeCustomerMessage(error, "Login failed. Check your email and password.")
        );
      }
    } finally {
      setLoggingIn(false);
    }
  };

  if (authReady && currentUser) {
    return <Navigate to={getLandingPath(currentUser.role)} replace />;
  }

  return (
    <div className="app-page">
      <Navbar />

      <section className="auth-section login-experience">
        <div className="login-shell">
          <div className="login-visual">
            {commercialEnabled && !commercialFailed ? (
              <video
                ref={videoRef}
                className="login-commercial-media"
                src="/media/quickbite-commercial.mp4"
                poster="/quickbite-commercial-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="none"
                aria-hidden="true"
                onPlay={() => setCommercialPlaying(true)}
                onPause={() => setCommercialPlaying(false)}
                onError={() => {
                  setCommercialFailed(true);
                  setCommercialPlaying(false);
                  setCommercialEnabled(false);
                }}
              />
            ) : (
              <img className="login-commercial-media" src="/quickbite-commercial-poster.jpg" alt="" aria-hidden="true" decoding="async" />
            )}
            <button
              className="login-commercial-toggle"
              type="button"
              onClick={toggleCommercial}
              disabled={commercialFailed}
              aria-label={commercialFailed ? "Commercial unavailable" : commercialPlaying ? "Pause QuickBite commercial" : "Play QuickBite commercial"}
              aria-pressed={commercialPlaying}
            >
              {commercialFailed ? "Unavailable" : commercialPlaying ? "Pause" : "Play"}
            </button>
            <div className="login-visual-content">
              <span className="login-visual-kicker">THE QUICKBITE EXPERIENCE</span>
              <h2>Crave. Order. Enjoy.</h2>
              <p>Your favourites, delivered.</p>
            </div>
          </div>

          <div className="login-form-area">
            <form className="auth-card login-glass-card" onSubmit={handleSubmit}>
              <div className="login-brand"><span className="login-brand-icon"><Icon name="menu" size={25} /></span><span>QuickBite<span className="login-brand-dot">.</span></span></div>
              <span className="login-eyebrow">YOUR TABLE IS WAITING</span>
              <h1>Welcome Back!</h1>
              <p className="login-intro">Sign in to continue your QuickBite experience.</p>

              {errorMessage && <div className="error-box" role="alert">{errorMessage}</div>}

              <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            className={errors.email ? "input-error" : ""}
            type="email"
            name="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            placeholder="you@example.com"
            value={formData.email}
            onChange={handleChange}
          />
          {errors.email && <span className="field-error" id="login-email-error">{errors.email}</span>}

              <label htmlFor="login-password">Password</label>
          <div className="password-field">
            <input
              id="login-password"
              className={errors.password ? "input-error" : ""}
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Enter password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              value={formData.password}
              onChange={handleChange}
            />
            <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {errors.password && (
            <span className="field-error" id="login-password-error">{errors.password}</span>
          )}

          <button type="submit" className="full-btn login-submit" disabled={loggingIn} aria-busy={loggingIn}>
            {loggingIn ? "Logging In..." : "Login"}
          </button>

          <p className="auth-bottom-text">
            New to QuickBite?{" "}
            <Link to="/register">Create Account</Link>
          </p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Login;
