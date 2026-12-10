import { useEffect, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import Icon from "./Icon";

const choices = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "System", icon: "monitor" },
];

export default function ThemeSelector() {
  const { mode, resolved, selectMode } = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  return <div className="theme-selector" ref={root}>
    <button type="button" className="theme-trigger" aria-label={`Appearance: ${mode}. Choose theme`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
      <Icon name={resolved === "dark" ? "moon" : "sun"} size={19} />
    </button>
    {open && <div className="theme-options" role="group" aria-label="Appearance">
      {choices.map((choice) => <button key={choice.value} type="button" aria-pressed={mode === choice.value} onClick={() => { selectMode(choice.value); setOpen(false); }}>
        <Icon name={choice.icon} size={17} /><span>{choice.label}</span>{mode === choice.value && <span aria-hidden="true">✓</span>}
      </button>)}
    </div>}
  </div>;
}
