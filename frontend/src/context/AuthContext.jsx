import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import api from "../api/api";
import { clearSession, isValidUser, readStoredSession, saveSession } from "./session";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [appearance, setAppearance] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [appearanceRevision, setAppearanceRevision] = useState(0);
  const photoUrlRef = useRef(null);

  const clearAppearance = useCallback(() => {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = null;
    setPhotoUrl(null);
    setAppearance(null);
  }, []);

  useEffect(() => {
    if (!currentUser?.id) return undefined;
    let active = true;
    const loadAppearance = async () => {
      try {
        const response = await api.get(`/users/${currentUser.id}/appearance`);
        let nextUrl = null;
        if (response.data.hasPhoto) {
          const photo = await api.get(`/users/${currentUser.id}/photo`, { responseType: "blob" });
          nextUrl = URL.createObjectURL(photo.data);
        }
        if (!active) { if (nextUrl) URL.revokeObjectURL(nextUrl); return; }
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = nextUrl;
        setPhotoUrl(nextUrl);
        setAppearance(response.data);
      } catch {
        if (active) { clearAppearance(); }
      }
    };
    void loadAppearance();
    return () => { active = false; };
  }, [currentUser?.id, appearanceRevision, clearAppearance]);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      const session = readStoredSession();
      if (!session) {
        if (active) { setCurrentUser(null); setAuthReady(true); }
        return;
      }
      try {
        const response = await api.get("/auth/me");
        if (!isValidUser(response.data) || response.data.id !== session.user.id ||
            response.data.role !== session.user.role) throw new Error("Session changed");
        if (active) setCurrentUser(response.data);
      } catch {
        clearSession();
        if (active) { clearAppearance(); setCurrentUser(null); }
      } finally {
        if (active) setAuthReady(true);
      }
    };
    const expire = () => { clearAppearance(); setCurrentUser(null); setAuthReady(true); };
    const pageShow = (event) => { if (event.persisted) void restore(); };
    window.addEventListener("quickbite:session-expired", expire);
    window.addEventListener("pageshow", pageShow);
    void restore();
    return () => {
      active = false;
      window.removeEventListener("quickbite:session-expired", expire);
      window.removeEventListener("pageshow", pageShow);
    };
  }, [clearAppearance]);

  useEffect(() => {
    if (!currentUser) return undefined;
    const session = readStoredSession();
    if (!session) return undefined;
    const timer = window.setTimeout(() => {
      clearSession();
      setCurrentUser(null);
    }, Math.max(0, Date.parse(session.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [currentUser]);

  const registerUser = async (formData) => (await api.post("/auth/register", formData)).data;

  const loginUser = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const user = saveSession(response.data);
    clearAppearance();
    setCurrentUser(user);
    setAuthReady(true);
    return user;
  };

  const updateCurrentUser = (updatedUser) => {
    const session = readStoredSession();
    if (!session || !isValidUser(updatedUser)) return;
    const user = { ...session.user, ...updatedUser };
    if (!isValidUser(user) || user.id !== session.user.id || user.role !== session.user.role) return;
    window.sessionStorage.setItem("quickbiteSession", JSON.stringify({ ...session, user }));
    setCurrentUser(user);
  };

  const logoutUser = () => { clearSession(); clearAppearance(); setCurrentUser(null); };
  const refreshAppearance = () => setAppearanceRevision((value) => value + 1);

  return (
    <AuthContext.Provider value={{ currentUser, authReady, registerUser, loginUser,
      updateCurrentUser, logoutUser, appearance, photoUrl, refreshAppearance, isLoggedIn: !!currentUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() { return useContext(AuthContext); }
