/** Loading placeholder that keeps the home layout in place while the app starts. */
export function AppSkeleton({ language = "ko" }: { language?: "ko" | "en" }) {
  const en = language === "en";
  return (
    <div className="page-shell skeleton-shell" role="status" aria-live="polite" aria-busy="true">
      <div className="mobile-app skeleton-app">
        <header className="skeleton-header">
          <div className="skeleton-header-copy">
            <span className="sk-block sk-line sk-w72" />
            <span className="sk-block sk-line sk-tall sk-w120" />
          </div>
          <span className="sk-block sk-pill" />
        </header>
        <main className="skeleton-main">
          <section className="skeleton-card">
            <div className="skeleton-card-top">
              <div className="skeleton-card-copy">
                <span className="sk-block sk-line sk-w88" />
                <span className="sk-block sk-line sk-tall sk-w150" />
              </div>
              <span className="sk-block sk-chip" />
            </div>
            <div className="skeleton-week">
              {Array.from({ length: 7 }, (_, index) => <span key={index} className="sk-block sk-dot" />)}
            </div>
          </section>
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton-step">
              <span className="sk-block sk-tile" />
              <div className="skeleton-step-copy">
                <span className="sk-block sk-line sk-tall sk-w70" />
                <span className="sk-block sk-line sk-w45" />
              </div>
              <span className="sk-block sk-arrow" />
            </div>
          ))}
        </main>
        <div className="skeleton-nav">
          {Array.from({ length: 5 }, (_, index) => <span key={index} className="sk-block sk-nav-item" />)}
        </div>
        <p className="skeleton-caption">{en ? "Preparing your study space…" : "학습 공간을 준비하고 있어요…"}</p>
      </div>
    </div>
  );
}
