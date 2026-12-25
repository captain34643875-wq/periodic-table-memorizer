import { APP_URL } from "../config"
import { Phone } from "./Phone"

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="wrap">
        <img className="hero__logo" src="/brand/logo-stacked.svg" alt="MEMORIUM" width={526} height={332} />

        <h1 className="display hero__title" id="hero-title">
          <span className="hero__line">Remember more.</span>
          <span className="hero__line">Learn smarter.</span>
        </h1>

        <p className="hero__sub">118개의 원소, 단순한 암기를 넘어 나만의 학습 경험으로.</p>

        <div className="hero__actions">
          {APP_URL ? (
            <a className="btn btn--primary" href={APP_URL} target="_blank" rel="noopener noreferrer">
              앱 시작하기
            </a>
          ) : (
            <a className="btn btn--primary" href="#experience">
              앱 화면 보기
            </a>
          )}
          <a className="btn btn--outline" href="#features">
            주요 기능 보기
          </a>
        </div>

        <div className="hero__visual">
          <Phone
            className="hero__phone--main"
            src="/screens/home.webp"
            alt="MEMORIUM 홈 화면 — 암기 진행률, 오늘의 목표, 연속 학습"
            priority
            sizes="(min-width: 680px) 296px, 68vw"
          />
          <Phone
            className="hero__phone--side"
            src="/screens/table.webp"
            alt="MEMORIUM 주기율표 화면 — 118개 원소를 분류별 색상으로 표시"
            priority
            sizes="(min-width: 680px) 252px, 40vw"
          />
        </div>
      </div>
    </section>
  )
}
