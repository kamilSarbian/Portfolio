import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const LANGUAGES = [
  { code: "en", labelKey: "nav.langEn" },
  { code: "pl", labelKey: "nav.langPl" },
  { code: "no", labelKey: "nav.langNo" },
];

function LanguageSwitch({ onChosen }) {
  const { t, i18n } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language || "en").slice(0, 2);

  return (
    <div className="lang-switch" role="group" aria-label={t("nav.language")}>
      {LANGUAGES.map(({ code, labelKey }) => (
        <button
          key={code}
          type="button"
          lang={code === "no" ? "nb" : code}
          aria-pressed={current === code}
          aria-label={t(labelKey)}
          title={t(labelKey)}
          onClick={() => {
            i18n.changeLanguage(code);
            onChosen?.();
          }}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function ThemeButton({ theme, onToggleTheme }) {
  const { t } = useTranslation();
  // The button shows the theme it switches to.
  const target = theme === "dark" ? t("nav.light") : t("nav.dark");

  return (
    <button
      type="button"
      className="theme-btn"
      aria-label={`${t("nav.toggleTheme")}: ${target}`}
      title={target}
      onClick={onToggleTheme}
    >
      <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
    </button>
  );
}

export default function Navbar({ theme, active, onToggleTheme, onGoHome, onGoProjects }) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navbarRef = useRef(null);

  useEffect(() => {
    function onDocClick(e) {
      if (navbarRef.current && !navbarRef.current.contains(e.target)) setMenuOpen(false);
    }

    function onEsc(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 721px)");

    function closeMobileMenuOnDesktop(e) {
      if (e.matches) setMenuOpen(false);
    }

    desktopQuery.addEventListener("change", closeMobileMenuOnDesktop);
    return () => {
      desktopQuery.removeEventListener("change", closeMobileMenuOnDesktop);
    };
  }, []);

  function go(handler) {
    setMenuOpen(false);
    handler();
  }

  return (
    <header className="navbar" ref={navbarRef}>
      <button type="button" className="brand" onClick={onGoHome}>
        <div className="nav-avatar">
          <img
            src="/avatar-40.webp"
            srcSet="/avatar-40.webp 40w, /avatar-80.webp 80w, /avatar-120.webp 120w"
            sizes="(max-width: 720px) 34px, 40px"
            alt="Kamil Sarbian"
            className="nav-avatar"
            width="40"
            height="55"
            decoding="async"
          />
        </div>

        <div className="brand-text">
          <div className="title">Kamil Sarbian</div>
          <div className="subtitle">{t("nav.openTo")}</div>
        </div>
      </button>

      <button
        type="button"
        className="nav-hamburger"
        aria-label={t(menuOpen ? "nav.closeMenu" : "nav.openMenu")}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((value) => !value)}
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </button>

      <div className="nav-actions nav-actions--desktop">
        <button type="button" className={active === "home" ? "btn primary" : "btn"} onClick={onGoHome}>
          {t("nav.home")}
        </button>

        <button type="button" className={active === "projects" ? "btn primary" : "btn"} onClick={onGoProjects}>
          {t("nav.projects")}
        </button>

        <LanguageSwitch />
        <ThemeButton theme={theme} onToggleTheme={onToggleTheme} />
      </div>

      {menuOpen && (
        <div className="nav-drawer">
          <button type="button" className={active === "home" ? "btn primary" : "btn"} onClick={() => go(onGoHome)}>
            {t("nav.home")}
          </button>

          <button type="button" className={active === "projects" ? "btn primary" : "btn"} onClick={() => go(onGoProjects)}>
            {t("nav.projects")}
          </button>

          <div className="nav-drawer-row">
            <LanguageSwitch onChosen={() => setMenuOpen(false)} />
            <ThemeButton theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      )}
    </header>
  );
}
