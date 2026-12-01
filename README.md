# Syuber

삼육대 캠퍼스 카풀 앱의 **발표용 MVP**입니다. PC 브라우저에서 휴대폰 크기 화면으로 조작하며, 결제·송금·기프티콘 발급은 모두 가상입니다(서버·외부 API 없음).

> 구독 → 운행 등록 → 검색 → 신청·수락 → 탑승 코드 → 출발·도착 → 실적 반영 → 기프티콘 교환

## 실행

```bash
npm install
npm run dev     # 개발 서버
npm test        # 도메인(reducer) 테스트
npm run build   # 타입 검사 + 빌드
```

## 구성

| 경로 | 내용 |
|---|---|
| `src/domain/` | 타입, 노선 규칙, 시드 데이터, 상태 전이(`reduce.ts`)와 테스트 |
| `src/screens/` | 공통·탑승자·운전자 화면 (스토리보드 기준) |
| `src/App.tsx`, `src/phone.tsx` | 폰 프레임과 시연 패널, 상대 폰 |
| `docs/` | 요구사항, 화면 흐름, 기술 설계, 인수 기준·발표 순서, 구현 계획 |

- 기술: Vite · React · TypeScript · Vitest
- 상태: `useReducer` + Context, 브라우저 `localStorage` 한 키에 저장 (시연 패널의 [초기화]로 시드 상태 복원)
- 시연 패널에서 계정(카풀러1, 기존 유저, 신규 가입자)을 바꾸고, 상대 역할이 필요하면 옆에 폰이 한 대 더 나타납니다.

## 시연 요약

탑승자는 월 구독료를 내고, 운전자는 완료 운행 10회마다 5,000P를 받아 기프티콘으로 교환합니다. 자세한 발표 조작 순서는 [`docs/04-acceptance-and-demo.md`](docs/04-acceptance-and-demo.md)를 보세요. 모든 값은 시연용이며 사업 정책이 아닙니다.
