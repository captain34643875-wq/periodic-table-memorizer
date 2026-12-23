import { useEffect, useState } from "react"
import { APP_URL } from "../config"

const LINKS = [
  { href: "#about", label: "소개" },
  { href: "#features", label: "기능" },
  { href: "#experience", label: "화면" },
  { href: "#developer", label: "개발자" },
]

export function Nav() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  // Close the mobile menu when the viewport grows past the mobile breakpoint.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 761px)")
    const onChange = () => {
      if (query.matches) setOpen(false)
    }
    query.addEventListener("change", onChange)
    return () => query.removeEventListener("change", onChange)
  }, [])

  return (
    <>
      <header className="nav">
        <div className="nav__inner">
        <a className="nav__logo" href="#top" aria-label="MEMORIUM 홈으로">
          <img src="/brand/logo.svg" alt="MEMORIUM" width={720} height={103} />
        </a>

        <nav aria-label="주요 메뉴">
          <ul className="nav__links">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a className="nav__link" href={link.href}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

          {APP_URL && (
            <a className="btn btn--primary btn--small nav__cta" href={APP_URL} target="_blank" rel="noopener noreferrer">
              앱 시작하기
            </a>
          )}

          <button
            type="button"
            className="nav__toggle"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
            onClick={() => setOpen((value) => !value)}
          >
            <span className="nav__toggle-bars" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Kept outside <header> so position: fixed is relative to the viewport, not the blurred nav. */}
      <div id="mobile-menu" className={`nav__panel${open ? " is-open" : ""}`} hidden={!open}>
        <nav aria-label="모바일 메뉴">
          <ul className="nav__panel-links">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a className="nav__panel-link" href={link.href} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {APP_URL && (
          <a
            className="btn btn--primary nav__panel-cta"
            href={APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            앱 시작하기
          </a>
        )}
      </div>
    </>
  )
}
