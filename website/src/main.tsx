import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App"
import { forwardAuthCallbackToApp } from "./authRedirect"

// Supabase 메일 링크가 소개 사이트로 열리면 앱의 해당 화면으로 넘긴다.
if (!forwardAuthCallbackToApp()) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
