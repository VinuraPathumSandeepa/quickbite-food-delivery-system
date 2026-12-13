import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Icon from "../components/Icon";
import AuthCommercial from "../components/AuthCommercial";
import ProfileCustomizationDialog from "../components/ProfileCustomizationDialog";
import api from "../api/api";
import { cropProfilePhoto } from "../utils/cropProfilePhoto";
import { useAuth } from "../context/AuthContext";
import {
  getBackendFieldErrors,
  safeCustomerMessage,
  validateRegisterForm,
} from "../utils/validation";

const registrationFields = [
  { name: "fullName", label: "Full Name", type: "text", autoComplete: "name", placeholder: "Your full name", icon: "user" },
  { name: "phone", label: "Phone Number", type: "tel", autoComplete: "tel", placeholder: "Your phone number", icon: "phone" },
  { name: "email", label: "Email Address", type: "email", autoComplete: "email", placeholder: "you@example.com", icon: "mail" },
  { name: "address", label: "Address", type: "text", autoComplete: "street-address", placeholder: "Your address", icon: "pin" },
  { name: "password", label: "Password", type: "password", autoComplete: "new-password", placeholder: "Create a password", icon: "lock" },
  { name: "confirmPassword", label: "Confirm Password", type: "password", autoComplete: "new-password", placeholder: "Re-enter password", icon: "lock" },
];

const deliveryFields = [
  { name: "vehicleType", label: "Vehicle Type", type: "text", placeholder: "Example: Motor Bike", icon: "delivery" },
  { name: "vehicleNumber", label: "Vehicle Number", type: "text", placeholder: "Example: WP ABC 1234", icon: "delivery" },
];

function Register() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    address: "",
    role: "CUSTOMER",
    vehicleType: "",
    vehicleNumber: "",
  });
  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [registering, setRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selection, setSelection] = useState(null);
  const [draftSelection, setDraftSelection] = useState(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [registered, setRegistered] = useState(false);
  const customizeRef = useRef(null);
  const previewUrls = useRef(new Set());

  useEffect(() => {
    const urls = previewUrls.current;
    return () => { for (const url of urls) URL.revokeObjectURL(url); };
  }, []);

  const openCustomization = () => { setDraftSelection(selection); setCustomizeOpen(true); };
  const changeDraft = (next) => {
    if (draftSelection?.previewUrl && draftSelection.previewUrl !== selection?.previewUrl && draftSelection.previewUrl !== next?.previewUrl) {
      URL.revokeObjectURL(draftSelection.previewUrl);
    }
    if (next?.type === "photo" && next.file !== draftSelection?.file) {
      const previewUrl = URL.createObjectURL(next.file);
      previewUrls.current.add(previewUrl);
      setDraftSelection({ ...next, previewUrl });
    } else setDraftSelection(next);
  };
  const closeCustomization = () => {
    if (draftSelection?.previewUrl && draftSelection.previewUrl !== selection?.previewUrl) URL.revokeObjectURL(draftSelection.previewUrl);
    setCustomizeOpen(false);
    setDraftSelection(null);
  };
  const applyCustomization = () => {
    if (selection?.previewUrl && selection.previewUrl !== draftSelection?.previewUrl) URL.revokeObjectURL(selection.previewUrl);
    setSelection(draftSelection);
    setCustomizeOpen(false);
    setDraftSelection(null);
  };

  const nameParts = formData.fullName.trim().split(/\s+/).filter(Boolean);
  const initials = nameParts.length ? `${nameParts[0][0]}${nameParts.length > 1 ? nameParts.at(-1)[0] : ""}`.toUpperCase() : "QB";
  const selectedImage = selection?.type === "avatar" ? `/avatars/${selection.id}.svg` : selection?.type === "photo" ? selection.previewUrl : null;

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
    setSuccessMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (registered) return;
    setErrorMessage("");
    setSuccessMessage("");
    const validationErrors = validateRegisterForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const registerPayload = {
      fullName: formData.fullName,
      email: formData.email,
      password: formData.password,
      phone: formData.phone,
      address: formData.address,
      role: formData.role,
      vehicleType: formData.vehicleType,
      vehicleNumber: formData.vehicleNumber,
    };

    try {
      setRegistering(true);
      const created = await registerUser(registerPayload);
      setRegistered(true);
      let customizationFailed = false;
      if (selection) {
        try {
          const login = await api.post("/auth/login", { email: formData.email, password: formData.password });
          const authorization = `Bearer ${login.data.accessToken}`;
          if (selection.type === "avatar") {
            await api.put(`/users/${created.id}/avatar`, { avatarId: selection.id }, { headers: { Authorization: authorization } });
          } else {
            const cropped = await cropProfilePhoto(selection.file, selection.x, selection.y);
            const multipart = new FormData();
            multipart.append("photo", cropped);
            await api.put(`/users/${created.id}/photo`, multipart, { headers: { Authorization: authorization, "Content-Type": "multipart/form-data" } });
          }
        } catch {
          customizationFailed = true;
        }
      }
      setSuccessMessage(customizationFailed
        ? "Account created. Your photo or avatar could not be saved; you can retry from My Profile after login."
        : formData.role === "DELIVERY"
          ? "Application received. An Admin must approve your account before deliveries. Please log in to check status."
          : "Account created successfully. Please login.");
      setTimeout(() => {
        navigate("/login");
      }, customizationFailed ? 4000 : 1200);
    } catch (error) {
      const backendErrors = getBackendFieldErrors(error);
      if (Object.keys(backendErrors).length > 0) {
        setErrors(backendErrors);
      } else {
        setErrorMessage(
          safeCustomerMessage(error, "Registration failed. Please try again.")
        );
      }
    } finally {
      setRegistering(false);
    }
  };

  const renderField = ({ name, label, type, autoComplete, placeholder, icon }) => {
    const id = `register-${name}`;
    const input = (
      <input
        id={id}
        className={errors[name] ? "input-error" : ""}
        type={type === "password" && showPassword ? "text" : type}
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={formData[name]}
        onChange={handleChange}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${id}-error` : undefined}
      />
    );

    return (
      <div className="register-field" key={name}>
        <label htmlFor={id}><Icon name={icon} size={15} />{label}</label>
        {name === "password" ? (
          <div className="password-field">
            {input}
            <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide passwords" : "Show passwords"} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button>
          </div>
        ) : input}
        {errors[name] && <span className="field-error" id={`${id}-error`}>{errors[name]}</span>}
      </div>
    );
  };

  return (
    <div className="app-page">
      <Navbar />
      <section className="auth-section login-experience register-experience">
        <div className="login-shell register-shell">
          <div className="login-form-area register-form-area">
            <form className="auth-card login-glass-card register-glass-card" onSubmit={handleSubmit}>
              <div className="login-brand register-brand"><span className="login-brand-icon"><Icon name="menu" size={25} /></span><span>QuickBite<span className="login-brand-dot">.</span></span></div>
              <span className="login-eyebrow">JOIN QUICKBITE</span>
              <h1>Create Account</h1>
              <p className="login-intro">Register as a customer or delivery person.</p>

              {errorMessage && <div className="error-box" role="alert">{errorMessage}</div>}
              {successMessage && <div className="success-box" role="status">{successMessage}</div>}

              <fieldset className="register-role-group">
                <legend>Account type</legend>
                <div className="register-role-options">
                  <label className={`register-role-card ${formData.role === "CUSTOMER" ? "selected" : ""}`}>
                    <input type="radio" name="role" value="CUSTOMER" checked={formData.role === "CUSTOMER"} onChange={handleChange} />
                    <Icon name="user" size={21} />
                    <span><strong>Customer</strong><small>Order your favourite food</small></span>
                  </label>
                  <label className={`register-role-card ${formData.role === "DELIVERY" ? "selected" : ""}`}>
                    <input type="radio" name="role" value="DELIVERY" checked={formData.role === "DELIVERY"} onChange={handleChange} />
                    <Icon name="delivery" size={23} />
                    <span><strong>Delivery Person</strong><small>Deliver with QuickBite</small></span>
                  </label>
                </div>
              </fieldset>

              <div className="register-field-grid">
                {registrationFields.map(renderField)}
                {formData.role === "DELIVERY" && deliveryFields.map(renderField)}
              </div>

              <div className="register-profile-summary">
                <span className="register-profile-preview">{selectedImage ? <img src={selectedImage} alt="" /> : initials}</span>
                <div className="register-profile-copy"><strong>Profile image <span>Optional</span></strong><small>{selection?.type === "photo" ? "Your cropped photo is selected" : selection?.type === "avatar" ? "Illustrated avatar selected" : "We'll use your initials"}</small></div>
                <button type="button" className="register-customize-btn" onClick={openCustomization} ref={customizeRef} disabled={registering || registered}>Customize profile</button>
              </div>

              <button type="submit" className="full-btn login-submit register-submit" disabled={registering || registered} aria-busy={registering}>
                {registering ? "Creating Account..." : "Create Account"}
              </button>
              <p className="auth-bottom-text">Already have an account? <Link to="/login">Login</Link></p>
            </form>
          </div>
          <AuthCommercial headline="Good food. Great moments." subtitle="Your favourites are just a few taps away." />
        </div>
      </section>
      {customizeOpen && <ProfileCustomizationDialog value={draftSelection} onChange={changeDraft} onApply={applyCustomization} onClose={closeCustomization} triggerRef={customizeRef} />}
    </div>
  );
}

export default Register;
