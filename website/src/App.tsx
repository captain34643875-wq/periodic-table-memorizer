import { About } from "./components/About"
import { Developer } from "./components/Developer"
import { Experience } from "./components/Experience"
import { Features } from "./components/Features"
import { Footer } from "./components/Footer"
import { Hero } from "./components/Hero"
import { Nav } from "./components/Nav"

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        본문으로 건너뛰기
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <About />
        <Features />
        <Experience />
        <Developer />
      </main>
      <Footer />
    </>
  )
}
