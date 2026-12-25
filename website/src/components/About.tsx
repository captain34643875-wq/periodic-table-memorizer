import { Reveal } from "./Reveal"

const STATS = [
  { value: "118", label: "원소 데이터" },
  { value: "3", label: "학습 방식" },
  { value: "4", label: "학습 업적" },
]

export function About() {
  return (
    <section className="section section--light" id="about" aria-labelledby="about-title">
      <div className="wrap">
        <Reveal className="about__head">
          <p className="eyebrow">MEMORIUM 소개</p>
          <h2 className="h2" id="about-title">
            외우는 것으로
            <br />
            끝내지 않습니다.
          </h2>
        </Reveal>

        <Reveal>
          <p className="about__statement">
            주기율표를 보고, 카드로 익히고, 퀴즈로 확인합니다.
            <br />
            잊어버릴 때쯤 다시 만납니다.
          </p>
        </Reveal>

        <Reveal>
          <div className="stats">
            {STATS.map((stat) => (
              <div key={stat.label}>
                <p className="stat__num">{stat.value}</p>
                <p className="stat__label">{stat.label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
