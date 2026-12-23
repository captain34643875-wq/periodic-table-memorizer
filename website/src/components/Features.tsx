import { Phone } from "./Phone"
import { Reveal } from "./Reveal"

const FEATURES = [
  {
    index: "01",
    title: "118개 원소를 한눈에",
    text: "분류별 색상으로 원소의 위치를 익히고, 원소를 누르면 상세 정보를 확인합니다.",
    phone: {
      src: "/screens/table.webp",
      alt: "118개 원소가 분류별 색상으로 표시된 주기율표 화면",
    },
  },
  {
    index: "02",
    title: "문제를 풀수록 기억이 남습니다",
    text: "플래시카드로 익히고, 퀴즈로 확인합니다. 틀린 원소는 오답 노트에 기록됩니다.",
    phone: {
      src: "/screens/quiz-answer.webp",
      alt: "세슘의 원소 기호를 묻는 퀴즈에서 정답 피드백을 보여주는 화면",
    },
  },
  {
    index: "03",
    title: "잊어버릴 때쯤, 다시 만납니다",
    text: "틀린 원소는 내일 다시, 맞힌 원소는 더 늦게 다시 만납니다.",
    phone: {
      src: "/screens/review.webp",
      alt: "오늘의 복습 목표와 복습 방식을 안내하는 스마트 복습 화면",
    },
  },
]

const MORE = [
  { title: "학습 기록과 경험치", desc: "퀴즈를 풀면 XP가 쌓입니다." },
  { title: "연속 학습 기록", desc: "오늘의 목표와 주간 기록." },
  { title: "업적 시스템", desc: "첫 퀴즈부터 완벽한 한 세트까지." },
  { title: "검색과 한국어·영어", desc: "이름·기호·번호로 찾고, 두 언어로 사용합니다." },
]

export function Features() {
  return (
    <section className="section section--white" id="features" aria-labelledby="features-title">
      <div className="wrap">
        <Reveal className="features__head">
          <p className="eyebrow">주요 기능</p>
          <h2 className="h2" id="features-title">
            배우고, 확인하고,
            <br />
            다시 기억합니다.
          </h2>
        </Reveal>

        {FEATURES.map((feature) => (
          <article className="feature" key={feature.index}>
            <Reveal className="feature__text">
              <p className="feature__index">{feature.index}</p>
              <h3 className="h3 feature__title">{feature.title}</h3>
              <p className="copy">{feature.text}</p>
            </Reveal>
            <Reveal className="feature__visual" delay={100}>
              <Phone
                className="feature__phone"
                src={feature.phone.src}
                alt={feature.phone.alt}
                sizes="(min-width: 761px) 260px, 62vw"
              />
            </Reveal>
          </article>
        ))}

        <div className="more">
          <Reveal>
            <p className="eyebrow">더 많은 기능</p>
            <h3 className="h3">매일 이어가도록 돕습니다.</h3>
          </Reveal>
          <div className="more__grid">
            {MORE.map((item, index) => (
              <Reveal key={item.title} delay={index * 80}>
                <h4 className="more__title">{item.title}</h4>
                <p className="more__desc">{item.desc}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
