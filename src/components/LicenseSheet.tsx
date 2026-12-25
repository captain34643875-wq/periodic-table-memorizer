import { useEffect } from "react";

type LicenseNotice = { name: string; license: string; holder: string; note?: { ko: string; en: string } };

const RUNTIME: LicenseNotice[] = [
  { name: "React", license: "MIT", holder: "Meta Platforms, Inc. and affiliates" },
  { name: "React DOM", license: "MIT", holder: "Meta Platforms, Inc. and affiliates" },
  { name: "@supabase/supabase-js", license: "MIT", holder: "Supabase" },
  { name: "@weglot/translate-react", license: "Apache-2.0", holder: "Weglot" },
  { name: "Paperlogy (font)", license: "OFL-1.1", holder: "The PAPERLOGY Authors" },
];

const TOOLS: LicenseNotice[] = [
  { name: "Vite", license: "MIT", holder: "VoidZero Inc. and Vite contributors" },
  { name: "TypeScript", license: "Apache-2.0", holder: "Microsoft Corp." },
  { name: "Tailwind CSS", license: "MIT", holder: "Tailwind Labs, Inc." },
  { name: "@tailwindcss/vite", license: "MIT", holder: "Tailwind Labs, Inc." },
  { name: "@vitejs/plugin-react", license: "MIT", holder: "Vite contributors" },
];

export function LicenseSheet({ en, onClose }: { en: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const renderList = (items: LicenseNotice[]) => (
    <div className="license-list">
      {items.map((item) => (
        <div key={item.name} className="license-item">
          <div><strong>{item.name}</strong><span>{item.license}</span></div>
          <small>{item.holder}</small>
        </div>
      ))}
    </div>
  );
  return (
    <div className="auth-legal-backdrop" role="dialog" aria-modal="true" aria-labelledby="license-sheet-title" onClick={onClose}>
      <section className="auth-legal-sheet" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="license-sheet-title">{en ? "Open source licenses" : "오픈소스 라이선스"}</h2>
          <button type="button" className="auth-legal-close" onClick={onClose} aria-label={en ? "Close" : "닫기"}>✕</button>
        </header>
        <p className="auth-legal-lead">
          {en
            ? "MEMORIUM is built with the open source software below. Each project is distributed under its own license, and the full license text is included in the package."
            : "MEMORIUM은 아래 오픈소스 소프트웨어로 만들어졌어요. 각 프로젝트는 저마다의 라이선스로 배포되며, 전체 라이선스 전문은 해당 패키지에 들어 있어요."}
        </p>
        <div className="auth-legal-body">
          <div>
            <h3>{en ? "Used in the app" : "앱에 사용한 라이브러리"}</h3>
            {renderList(RUNTIME)}
          </div>
          <div>
            <h3>{en ? "Build tools" : "빌드 도구"}</h3>
            {renderList(TOOLS)}
          </div>
          <div>
            <h3>{en ? "License notes" : "라이선스 안내"}</h3>
            <p>
              {en
                ? "MIT and Apache-2.0 allow use, change and redistribution, including commercial use, if the copyright notice and license text are kept. The Paperlogy font is used under the SIL Open Font License 1.1. This app is not affiliated with or endorsed by these projects."
                : "MIT와 Apache-2.0 라이선스는 저작권 고지와 라이선스 전문을 유지하면 사용, 수정, 재배포(상업적 이용 포함)를 허용해요. Paperlogy 글꼴은 SIL Open Font License 1.1에 따라 사용해요. 이 앱은 해당 프로젝트와 제휴하거나 후원을 받지 않았어요."}
            </p>
          </div>
        </div>
        <button type="button" className="auth-primary" onClick={onClose}>{en ? "Close" : "확인"}</button>
      </section>
    </div>
  );
}
