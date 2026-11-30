# Periodic Table 학습 시스템 개선 계획

## 목표
기존 React + Vite 구조, Liquid Glass 스타일, Supabase 학습 동기화, 하단 고정 내비게이션을 유지하면서 모바일 390px 기준의 원소 암기 플래시카드 모드를 추가한다.

## 현재 구조
- `src/App.tsx`: 홈, 주기율표, 퀴즈, 오답 노트, 통계, 설정 화면과 로컬 학습 상태를 관리한다.
- `src/data.ts`: 118개 원소의 이름, 기호, 원자번호, 원자량, 분류, 주기, 상온 상태를 제공한다.
- `src/lib/learningSync.ts`: 기존 `set_element_learned`, `record_quiz_answer` RPC와 학습 데이터 조회를 담당한다.
- `src/index.css`: 모바일 앱 컨테이너, Liquid Glass 카드, 하단 내비게이션, 퀴즈 피드백 스타일을 제공한다.

## 디자인 선택
- **Design Movement**: 모바일 학습 앱 위에 얹은 Apple-inspired neutral Liquid Glass — 확률 0.06
- **Core Principles**: 한 화면 한 행동, 큰 터치 영역, 정보 계층 분리, 상태 색상은 의미가 있을 때만 사용한다.
- **Color Philosophy**: 기존 차콜 배경과 반투명 중성 유리를 유지하고, 진행 상태는 기존 브랜드 블루로 제한한다.
- **Layout Paradigm**: 390px 세로 화면에서 카드 중심의 단일 흐름을 사용하며, 데스크톱에서도 모바일 폭을 확장하지 않는다.
- **Signature Elements**: 뒤집히는 원소 카드, 얇은 유리 반사선, 하단 고정 앱 내비게이션.
- **Interaction Philosophy**: 카드 탭은 즉시 뒤집히고, 완료 표시는 즉각적인 시각 피드백과 서버 동기화로 이어진다.
- **Animation**: 카드 flip은 짧고 부드럽게, 정답/완료 상태는 작은 scale과 opacity 변화로 표현하며 reduced-motion에서는 비활성화한다.
- **Typography System**: 기존 시스템 산세리프와 숫자 중심 hierarchy를 유지한다.
- **Brand Essence**: 주기율표를 부담 없이 매일 기억하게 하는 차분한 과학 학습 앱. 차분하고 정확하며 격려하는 성격.
- **Brand Voice**: “한 장씩 익혀 볼까요?”, “기억했으면 완료로 표시해 주세요.”
- **Signature Brand Color**: 기존 `#3182F6`을 진행·주요 액션에만 사용한다.

## 구현 범위
1. 기존 퀴즈 메뉴에 원소 암기 카드 진입점 추가
2. 원소 카드 앞면에 원자번호·기호·이름·원자량 표시
3. 카드 뒷면에 영문명·분류·상온 상태·주기/족 표시
4. 카드 탭 뒤집기, 이전/다음, 학습 완료 및 진행률 구현
5. 기존 `setElementLearned` RPC를 사용해 로그인 사용자 학습 상태 동기화
6. 390px 기준 touch target, safe area, 가로 스크롤 방지 스타일 추가
7. 기존 퀴즈·오답·통계·DB 구조는 변경하지 않음
