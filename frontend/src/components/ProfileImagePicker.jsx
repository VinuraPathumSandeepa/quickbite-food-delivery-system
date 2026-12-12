import { useEffect, useState } from "react";

const avatars = Array.from({ length: 8 }, (_, index) => `avatar-${String(index + 1).padStart(2, "0")}`);

export default function ProfileImagePicker({ value, onChange, onError, label = "Choose your look", currentAvatarId, currentLabel, resetValue = null }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const activePreviewUrl = previewUrl || value?.previewUrl;
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => { if (value?.type !== "photo" && previewUrl) URL.revokeObjectURL(previewUrl); }, [value?.type, previewUrl]);

  const chooseFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onError?.("Choose a JPEG, PNG, or WebP photo up to 5 MB.");
      return;
    }
    onError?.("");
    setPreviewUrl(URL.createObjectURL(file));
    onChange({ type: "photo", file, x: 50, y: 50 });
  };

  return <fieldset className="profile-image-picker">
    <legend>{label}</legend>
    <p>Optional. Choose an illustration or crop your own photo. You can change it later.</p>
    <div className="profile-image-options" role="group" aria-label="Profile appearance">
      {avatars.map((id) => <button type="button" key={id} className={`avatar-option ${(value?.type === "avatar" ? value.id === id : !value && currentAvatarId === id) ? "selected" : ""}`}
        aria-label={`Select illustrated avatar ${Number(id.slice(-2))}`} aria-pressed={value?.type === "avatar" ? value.id === id : !value && currentAvatarId === id}
        onClick={() => { onError?.(""); setPreviewUrl(null); onChange({ type: "avatar", id }); }}>
        <img src={`/avatars/${id}.svg`} alt="" loading="lazy" />
      </button>)}
    </div>
    <div className="profile-image-actions">
      <label className="profile-photo-upload">Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} /></label>
      <button type="button" className="profile-image-reset" onClick={() => { setPreviewUrl(null); onChange(resetValue); onError?.(""); }}>Use initials</button>
    </div>
    {value?.type === "photo" && activePreviewUrl && <div className="profile-crop-row">
      <img className="profile-crop-preview" src={activePreviewUrl} alt="Square crop preview" style={{ objectPosition: `${value.x}% ${value.y}%` }} />
      <div className="profile-crop-controls">
        <label>Move left or right<input type="range" min="0" max="100" value={value.x} onChange={(event) => onChange({ ...value, x: Number(event.target.value) })} /></label>
        <label>Move up or down<input type="range" min="0" max="100" value={value.y} onChange={(event) => onChange({ ...value, y: Number(event.target.value) })} /></label>
      </div>
    </div>}
    {!value && <span className="profile-image-hint">{currentLabel || "Default: your initials"}</span>}
    {value?.type === "default" && <span className="profile-image-hint">Initials selected. Save to apply.</span>}
  </fieldset>;
}
