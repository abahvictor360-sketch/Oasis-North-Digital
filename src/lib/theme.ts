// Light / dark theme. The visitor's choice ("light" or "dark") is saved in
// localStorage; with nothing saved, the site follows the system setting.
// <html data-theme> always holds the theme in effect, and
// <html data-theme-pref> holds the choice ("system", "light" or "dark").

export type ThemePref = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
const CHANGE_EVENT = "themechange";

// Runs inline in <head> before first paint, so there is no flash of the
// wrong theme. It also keeps following the system setting while the
// visitor has not picked a theme.
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: light)");function p(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");return t==="light"||t==="dark"?t:"system"}catch(e){return"system"}}function a(){var t=p();d.setAttribute("data-theme-pref",t);d.setAttribute("data-theme",t==="system"?(m.matches?"light":"dark"):t)}a();m.addEventListener("change",function(){a();window.dispatchEvent(new Event("${CHANGE_EVENT}"))})})();`;

export function getThemePref(): ThemePref {
  const v = document.documentElement.getAttribute("data-theme-pref");
  return v === "light" || v === "dark" ? v : "system";
}

export function getResolvedTheme(): "light" | "dark" {
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Storage blocked (private mode): the choice still applies to this page.
  }
  const root = document.documentElement;
  const resolved =
    pref === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : pref;
  root.setAttribute("data-theme-pref", pref);
  root.setAttribute("data-theme", resolved);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeTheme(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  // Another tab changed the saved theme.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    const v = e.newValue;
    setThemePref(v === "light" || v === "dark" ? v : "system");
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
