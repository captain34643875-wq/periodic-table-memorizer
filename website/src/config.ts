/**
 * 소개 사이트에서 사용하는 외부 주소입니다.
 * 앱을 배포한 뒤 VITE_APP_URL 환경변수에 실제 주소를 넣으면 "앱 시작하기" 링크가 나타납니다.
 * 주소가 없으면 죽은 링크 대신 사이트 안의 화면 섹션으로 안내합니다.
 */
export const APP_URL = (import.meta.env.VITE_APP_URL as string | undefined)?.trim() ?? ""

export const CONTACT_EMAIL = "captain34643875@gmail.com"

export const GITHUB_URL = "https://github.com/captain34643875-wq/periodic-table-memorizer"
