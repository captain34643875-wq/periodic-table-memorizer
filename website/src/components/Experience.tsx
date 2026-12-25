import { useCallback, useEffect, useRef, useState } from "react"
import { Phone } from "./Phone"
import { Reveal } from "./Reveal"

const SCREENS = [
  { src: "/screens/table.webp", title: "주기율표", desc: "118개 원소를 분류 색상으로 탐색" },
  { src: "/screens/quiz-answer.webp", title: "원소 퀴즈", desc: "즉시 확인하는 정답과 해설" },
  { src: "/screens/stats.webp", title: "학습 통계", desc: "암기 완성도, 정답률, 업적" },
  { src: "/screens/review.webp", title: "스마트 복습", desc: "잊어버리기 전에 다시 보는 원소" },
]

export function Experience() {
  const galleryRef = useRef<HTMLDivElement>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(true)

  const updateArrows = useCallback(() => {
    const node = galleryRef.current
    if (!node) return
    const maxScroll = node.scrollWidth - node.clientWidth
    setCanScrollPrev(node.scrollLeft > 4)
    setCanScrollNext(node.scrollLeft < maxScroll - 4)
  }, [])

  useEffect(() => {
    const node = galleryRef.current
    if (!node) return
    updateArrows()
    node.addEventListener("scroll", updateArrows, { passive: true })
    window.addEventListener("resize", updateArrows)
    return () => {
      node.removeEventListener("scroll", updateArrows)
      window.removeEventListener("resize", updateArrows)
    }
  }, [updateArrows])

  const scrollByPage = (direction: 1 | -1) => {
    const node = galleryRef.current
    if (!node) return
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const firstItem = node.querySelector<HTMLElement>(".gallery__item")
    const step = firstItem ? firstItem.offsetWidth + 24 : node.clientWidth * 0.8
    node.scrollBy({ left: step * 1.5 * direction, behavior: reduceMotion ? "auto" : "smooth" })
  }

  return (
    <section className="section section--dark" id="experience" aria-labelledby="experience-title">
      <div className="wrap">
        <div className="experience__head gallery__head">
          <Reveal>
            <p className="eyebrow">앱 화면</p>
            <h2 className="h2" id="experience-title">
              직접 확인해 보세요.
            </h2>
            <p className="lead">실제 앱 화면입니다. 옆으로 넘겨 보세요.</p>
          </Reveal>
          <div className="gallery__nav" aria-label="화면 더 보기">
            <button
              type="button"
              className="gallery__btn"
              aria-label="이전 화면"
              onClick={() => scrollByPage(-1)}
              disabled={!canScrollPrev}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M11 3.5 5.5 9l5.5 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              className="gallery__btn"
              aria-label="다음 화면"
              onClick={() => scrollByPage(1)}
              disabled={!canScrollNext}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M7 3.5 12.5 9 7 14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        <Reveal>
          <div className="gallery" ref={galleryRef} tabIndex={0} role="region" aria-label="MEMORIUM 앱 화면 갤러리">
            {SCREENS.map((screen) => (
              <figure className="gallery__item" key={screen.src}>
                <Phone src={screen.src} alt={`MEMORIUM ${screen.title} 화면 — ${screen.desc}`} sizes="(min-width: 640px) 256px, 68vw" />
                <figcaption className="gallery__caption">
                  <p className="gallery__title">{screen.title}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
