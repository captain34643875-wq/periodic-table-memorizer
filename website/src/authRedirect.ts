import { APP_URL } from "./config"

/** Supabase 메일 링크(재설정·인증·오류)가 붙어 돌아온 방문인지 확인한다. */
function isAuthCallback(search: URLSearchParams, hash: URLSearchParams): boolean {
  if (hash.get("type") === "recovery" || search.get("type") === "recovery") return true
  if (hash.get("auth") === "recovery" || search.get("auth") === "recovery") return true
  if (hash.get("access_token") || hash.get("error") || hash.get("error_code")) return true
  if (search.get("code") || search.get("token_hash") || search.get("error") || search.get("error_code")) return true
  return false
}

/**
 * Supabase 메일 링크가 소개 사이트 주소로 열렸을 때, 파라미터를 그대로 살려 앱 주소로
 * 넘긴다. 일반 방문과 소개 사이트의 기존 화면은 건드리지 않는다.
 */
export function forwardAuthCallbackToApp(): boolean {
  if (typeof window === "undefined" || !APP_URL) return false
  const search = new URLSearchParams(window.location.search)
  const rawHash = window.location.hash.replace(/^#/, "")
  const hash = new URLSearchParams(rawHash)
  if (!isAuthCallback(search, hash)) return false

  let target: URL
  try {
    target = new URL(APP_URL)
  } catch {
    return false
  }
  if (target.origin === window.location.origin && target.pathname === window.location.pathname) return false

  for (const [key, value] of search.entries()) target.searchParams.set(key, value)
  target.hash = rawHash
  window.location.replace(target.toString())
  return true
}
