import { CONTACT_EMAIL } from "../config"
import { Reveal } from "./Reveal"

export function Developer() {
  return (
    <section className="section section--white" id="developer" aria-labelledby="developer-title">
      <div className="wrap">
        <div className="developer__grid">
          <Reveal>
            <p className="eyebrow">개발자</p>
            <h2 className="h2" id="developer-title">
              개인의 꾸준함에서
              <br />
              시작했습니다.
            </h2>
            <div className="developer__copy">
              <p className="copy">
                주기율표를 외우기 어려운 지점에서 시작한 개인 프로젝트입니다. 매일 다시 찾게 되는 학습 경험을
                만들고 있습니다.
              </p>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <dl className="facts">
              <div className="facts__row">
                <dt>프로젝트</dt>
                <dd>MEMORIUM</dd>
              </div>
              <div className="facts__row">
                <dt>종류</dt>
                <dd>교육용 원소 암기 앱</dd>
              </div>
              <div className="facts__row">
                <dt>개발</dt>
                <dd>개인 프로젝트</dd>
              </div>
              <div className="facts__row">
                <dt>문의</dt>
                <dd>
                  <a className="text-link" href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </a>
                </dd>
              </div>
            </dl>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
