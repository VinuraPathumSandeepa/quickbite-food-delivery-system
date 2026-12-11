import { useAuth } from "../context/AuthContext";

export default function ProfileAvatar({ name, className = "", title }) {
  const { appearance, photoUrl } = useAuth();
  const parts = name?.trim().split(/\s+/).filter(Boolean) || [];
  const initials = parts.length ? `${parts[0][0]}${parts.length > 1 ? parts.at(-1)[0] : ""}`.toUpperCase() : "U";
  const source = photoUrl || (appearance?.avatarId ? `/avatars/${appearance.avatarId}.svg` : null);
  return <span className={className} title={title}>
    {source ? <img src={source} alt="" /> : initials}
  </span>;
}
