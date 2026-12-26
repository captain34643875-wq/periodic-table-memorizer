# 원소 암기

[![Checked by Trust](https://trust-backend-knnd76vaqq-du.a.run.app/api/badge/0dd72fa3-18ec-407e-b27d-54a8ba8939bb/image)](https://trust-scan.me/?utm_source=badge&utm_content=captain34643875-wq/periodic-table-memorizer)

중학생이 주기율표를 살펴보고 원소를 반복해서 암기할 수 있도록 만든 모바일 학습 앱입니다.  
주기율표 자체를 중심에 두면서, 즉시 피드백 퀴즈와 연속 학습 기록을 통해 꾸준한 학습을 돕습니다.

## 주요 기능

### 주기율표 학습

- 118개 원소의 원자번호, 원소 기호, 한국어 이름 표시
- 비금속, 전이 금속, 비활성 기체 등 원소 분류별 색상 구분
- 모바일 화면에서 자연스럽게 탐색할 수 있는 가로 스크롤
- 원소 선택 시 원자량, 분류, 주기, 족, 상태를 보여주는 Bottom Sheet
- 발견 연도, 발견자, 이름 유래, 주요 활용, 녹는점·끓는점·밀도·전기음성도를 담은 상세 정보
- 중학생 눈높이에 맞춘 간단한 원소 설명과 암기 팁
- 원소 이름·기호로 찾는 검색 화면

### 원소 퀴즈

- 4지선다 방식의 원소 암기 문제
- 문제 수, 출제 방식, 난이도 선택
- 답안 선택 즉시 정답과 오답 피드백 제공
- 정답 성공 모션과 절제된 오답 모션
- 알아보기 좋은 플래시카드 학습 화면
- 부드럽게 증가하는 문제 진행률
- 실제 정답 수와 XP를 보여주는 결과 화면
- 틀린 원소의 오답 노트 자동 기록
- 틀린 원소만 모아 다시 푸는 오답 복습

### 학습 동기 부여

- 현재 연속 학습 일수 표시
- 월요일부터 일요일까지의 주간 학습 기록
- 오늘 학습 완료 여부와 오늘의 목표 표시
- 학습 완료 시 진행률과 연속 기록 업데이트
- 최근 학습량과 정답률을 확인할 수 있는 통계 화면

### 모바일 UI

- 홈, 주기율표, 검색, 퀴즈의 4개 기본 메뉴와 더보기 메뉴(오답, 통계, 설정)
- 화면 하단에 고정된 플로팅 내비게이션
- 짙은 차콜 배경과 청록색 상호작용 포인트
- 한국어와 영어 화면 전환
- 오프라인일 때 학습 기록을 기기에 저장한다는 안내 배너
- 모션 감소 운영체제 설정 지원

### 계정과 기기 동기화

- Supabase Auth 기반 이메일 회원가입, 로그인, 로그아웃
- 비밀번호 재설정 메일과 새 비밀번호 설정
- 회원가입 후 닉네임을 `profiles`에 연결
- 세션 유지와 새로고침 후 자동 로그인
- 로그인 사용자의 원소 학습 상태, 퀴즈 기록, 오답, XP를 Supabase에 동기화
- 회원탈퇴 시 계정과 학습 기록 삭제
- 로그인하지 않은 경우에도 로컬 학습 기능을 계속 사용할 수 있는 게스트 모드
- 서버 RPC가 퀴즈 정답을 검증하고 중복 이벤트의 XP 중복 지급을 방지

> 소셜 로그인(Google, GitHub 등)은 지원하지 않습니다. 로그인은 이메일과 비밀번호만 사용합니다.

## 기술 스택

- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite 8](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript/introduction)
- [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html)

## 시작하기

### 요구 사항

- Node.js
- pnpm

프로젝트의 권장 도구 버전은 [`.mise.toml`](./.mise.toml)에서 확인할 수 있습니다.

### 설치

```bash
pnpm install
```

### Supabase 환경변수

프로젝트 루트에 `.env.local` 파일을 만들고 브라우저에서 사용할 수 있는 두 값만 설정합니다.

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-project-key
```

`.env.local`은 Git에서 제외됩니다. 실제 URL과 Publishable key는 소스 코드, README, GitHub에 직접 넣지 마세요. `service_role` key, Secret key, 데이터베이스 비밀번호는 브라우저 코드에 사용하지 않습니다.

환경변수를 변경한 뒤에는 Vite 개발 서버를 재시작해야 합니다.

```bash
pnpm dev --host 0.0.0.0 --port 8443
```

### Supabase migration

Supabase Dashboard의 SQL Editor 또는 관리되는 migration 절차를 사용해 다음 순서로 적용합니다.

1. [`supabase/migrations/20261129091500_create_learning_schema.sql`](./supabase/migrations/20261129091500_create_learning_schema.sql)
2. [`supabase/migrations/20261129200000_add_verified_learning_sync.sql`](./supabase/migrations/20261129200000_add_verified_learning_sync.sql)

첫 번째 migration은 `profiles`, `user_progress`, `daily_activity`, `study_sessions`, `xp_transactions`와 사용자별 RLS 정책을 생성합니다. 두 번째 migration은 118개 원소 catalog, 퀴즈 정답 검증 RPC, 원소 학습 상태 RPC, idempotent XP 지급 구조를 추가합니다.

클라이언트는 Publishable key로만 동작하며, XP ledger에 직접 쓰지 않습니다. XP와 정답 여부는 서버 함수가 검증하고, `auth.uid()` 기준으로 사용자 자신의 데이터만 조회할 수 있습니다.

### 개발 서버 실행

```bash
pnpm dev
```

### 프로덕션 빌드

```bash
pnpm build
```

### 빌드 결과 미리보기

```bash
pnpm preview
```

### 코드 포맷

```bash
pnpm format
```

> Figma Make 환경에서는 개발 서버가 자동으로 실행되므로 별도로 `pnpm dev`를 실행할 필요가 없습니다.

## 프로젝트 구조

```text
.
├── src/
│   ├── components/
│   │   ├── AuthScreen.tsx   # 이메일 로그인·회원가입·비밀번호 재설정·프로필 설정 화면
│   │   ├── AuthPanel.tsx    # 설정 화면의 계정 상태와 로그아웃
│   │   ├── AppSkeleton.tsx  # 인증 확인 중 표시하는 로딩 화면
│   │   └── ErrorBoundary.tsx # 렌더링 오류 처리
│   ├── lib/
│   │   ├── auth.ts          # Supabase Auth와 profiles 연결
│   │   ├── learningSync.ts  # 원소·퀴즈·XP 서버 동기화
│   │   └── supabase.ts      # 브라우저용 Supabase client 초기화
│   ├── App.tsx              # 인증 게이트, 화면, 학습 상태와 퀴즈 흐름
│   ├── data.ts              # 118개 원소 데이터
│   ├── elementDetails.ts    # 원소별 상세 정보와 출처
│   ├── elementFacts.ts      # 발견자·이름 유래·주요 활용 문구
│   ├── index.css            # 전역 스타일, Liquid Glass, 반응형 레이아웃
│   └── main.tsx             # React 애플리케이션 진입점
├── supabase/
│   └── migrations/          # DB schema, RLS, 검증형 학습 동기화 migration
├── public/           # 정적 파일
├── index.html        # Vite HTML 셸
├── package.json      # 의존성과 실행 스크립트
└── vite.config.ts    # Vite, React, Tailwind 설정
```

## 화면 구성

| 화면     | 설명                                                              |
| -------- | ----------------------------------------------------------------- |
| 홈       | 암기 진행률, 연속 학습, 오늘의 목표와 주기율표를 표시합니다.      |
| 주기율표 | 118개 원소를 분류별로 탐색하고 상세 정보를 확인합니다.            |
| 검색     | 원소 이름이나 기호로 원소를 찾아 상세 정보를 확인합니다.          |
| 퀴즈     | 플래시카드와 4지선다 문제로 원소 이름, 기호, 원자번호를 학습합니다. |
| 오답     | 퀴즈에서 틀린 원소를 모아 다시 확인합니다.                        |
| 통계     | 총 학습 원소, 퀴즈 풀이 수, 정답률과 최근 기록을 확인합니다.      |
| 설정     | 언어, 학습 목표, 계정과 데이터 초기화를 관리합니다.               |

## 데이터 저장 방식

로그인하지 않은 사용자의 학습 진행, 오답 노트, 통계, 설정은 브라우저 `localStorage`에 저장됩니다. 새로고침 후에도 유지되며 설정 화면의 데이터 초기화 버튼으로 학습 데이터를 초기화할 수 있습니다.

로그인한 사용자는 로컬 상태를 계속 사용할 수 있고, 동시에 Supabase에서 계정별 학습 상태를 불러옵니다. 퀴즈 답안과 XP는 서버 검증 RPC를 통해 저장되며, 동일한 이벤트 ID가 다시 전송되어도 XP가 중복 지급되지 않도록 설계되어 있습니다. 날짜 기반 활동은 한국 사용자 기준 `Asia/Seoul` 날짜를 사용합니다.

원소 기준 데이터는 IUPAC 및 PubChem 주기율표 자료를 기준으로 검증한 118개 원소 데이터를 사용합니다. 발견자·이름 유래·주요 활용은 Wikipedia와 Wikidata를 참고했습니다. 실제로 측정된 값이 없는 원소는 물리량을 지어내지 않고 '정보 없음'으로 표시합니다.

## 검증 명령

```bash
pnpm exec tsc --noEmit
pnpm build
git diff --check
```
