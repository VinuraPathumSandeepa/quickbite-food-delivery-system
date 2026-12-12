import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import ProfileImagePicker from "./ProfileImagePicker";

export default function ProfileCustomizationDialog({ value, onChange, onApply, onClose, triggerRef }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [error, setError] = useState("");

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== "Tab") return;
      const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]):not([type="file"])')]
        .filter((element) => element.getClientRects().length > 0);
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
  }, [triggerRef]);

  return createPortal(<div className="profile-dialog-layer">
    <button type="button" className="profile-dialog-overlay" aria-label="Close profile customization" tabIndex={-1} onClick={onClose} />
    <section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title" ref={dialogRef}>
      <div className="profile-dialog-header">
        <div><span className="login-eyebrow">MAKE IT YOURS</span><h2 id="profile-dialog-title">Customize profile</h2><p>Choose a photo, an illustration, or your initials.</p></div>
        <button type="button" className="profile-dialog-close" aria-label="Close profile customization" onClick={onClose} ref={closeRef}><Icon name="close" size={19} /></button>
      </div>
      <ProfileImagePicker value={value} onChange={onChange} onError={setError} label="Photo or illustrated avatar" />
      {error && <div className="error-box" role="alert">{error}</div>}
      <div className="profile-dialog-actions">
        <button type="button" className="profile-dialog-cancel" onClick={onClose}>Cancel</button>
        <button type="button" className="profile-dialog-apply" onClick={onApply} disabled={Boolean(error)}>Use this look</button>
      </div>
    </section>
  </div>, document.body);
}
