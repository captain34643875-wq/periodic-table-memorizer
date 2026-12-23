import { APP_URL, CONTACT_EMAIL, GITHUB_URL } from "../config"

export function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="wrap">
        <div className="footer__top">
          <a className="footer__logo" href="#top" aria-label="MEMORIUM 홈으로">
            <img src="/brand/logo.svg" alt="MEMORIUM" width={720} height={103} />
          </a>
          <ul className="footer__links">
            {APP_URL && (
              <li>
                <a href={APP_URL} target="_blank" rel="noopener noreferrer">
                  앱 바로가기
                </a>
              </li>
            )}
            <li>
              <a href="#features">기능</a>
            </li>
            <li>
              <a href="#experience">화면</a>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`}>문의하기</a>
            </li>
            <li>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
          </ul>
        </div>

        <div className="footer__bottom">
          <p>© 2026 MEMORIUM. All rights reserved.</p>
          <p>원소 데이터: IUPAC·PubChem 기준 · 개인 개발 프로젝트</p>
        </div>
      </div>
    </footer>
  )
}
