import { useEffect, useState } from "react";

const KEY = "formulista-theme";

/** Runs before paint: saved choice wins, otherwise the system preference. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}");var d=t?t==="dark":true;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* storage blocked: the choice lasts this visit only */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark ?? false}
      aria-label={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
      className="fixed right-3 top-3 z-50 flex items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1.5 text-xs font-semibold text-card-foreground shadow-[3px_3px_0_var(--color-hard-shadow)] transition-colors hover:border-primary hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:right-5 sm:top-5"
    >
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
      <span>{dark ? "Claro" : "Escuro"}</span>
    </button>
  );
}
