import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Icon from "../components/Icon";
import AuthCommercial from "../components/AuthCommercial";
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

      navigate(getLandingPath(user.role, user.deliveryApprovalStatus), { replace: true });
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
    return <Navigate to={getLandingPath(currentUser.role, currentUser.deliveryApprovalStatus)} replace />;
  }

  return (
    <div className="app-page">
      <Navbar />

      <section className="auth-section login-experience">
        <div className="login-shell">
          <AuthCommercial headline="Crave. Order. Enjoy." subtitle="Your favourites, delivered." />

          <div className="login-form-area">
            <form className="auth-card login-glass-card" onSubmit={handleSubmit}>
              <div className="login-brand"><span className="login-brand-icon"><Icon name="menu" size={25} /></span><span>QuickBite<span className="login-brand-dot">.</span></span></div>
              <span className="login-eyebrow">WELCOME TO QUICKBITE</span>
              <h1>Welcome Back!</h1>
              <p className="login-intro">Your next favourite meal is just a sign in away.</p>

              {errorMessage && <div className="error-box" role="alert">{errorMessage}</div>}

              <div className="auth-field">
                <label htmlFor="login-email"><Icon name="mail" size={16} /> Email address</label>
                <input id="login-email" className={errors.email ? "input-error" : ""} type="email" name="email"
                  autoComplete="email" aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  placeholder="you@example.com" value={formData.email} onChange={handleChange} />
                {errors.email && <span className="field-error" id="login-email-error" role="alert">{errors.email}</span>}
              </div>

              <div className="auth-field">
                <label htmlFor="login-password"><Icon name="lock" size={16} /> Password</label>
                <div className="password-field">
                  <input id="login-password" className={errors.password ? "input-error" : ""}
                    type={showPassword ? "text" : "password"} name="password" placeholder="Enter password"
                    autoComplete="current-password" aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "login-password-error" : undefined}
                    value={formData.password} onChange={handleChange} />
                  <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {errors.password && <span className="field-error" id="login-password-error" role="alert">{errors.password}</span>}
              </div>

              <button type="submit" className="full-btn login-submit" disabled={loggingIn} aria-busy={loggingIn}>
                {loggingIn ? "Signing in..." : "Login"}
              </button>
              <p className="auth-bottom-text">New to QuickBite? <Link to="/register">Create Account</Link></p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Login;
