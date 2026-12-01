// 시연용 값 — 사업 정책으로 확정된 값이 아니다 (01 문서 §6.1)
export const SUB_PRICE = 9900;
export const SUB_DAYS = 30;
export const N = 10;
export const REWARD = 5000;
export const ITEMS = [
  { id: 'coffee', name: '커피 교환권', points: 4500 },
  { id: 'store', name: '편의점 상품권', points: 5000 },
  { id: 'meal', name: '학식 식권', points: 6000 },
] as const;

export const PICKUPS = ['도서관 앞', '바울관 옆', '정문 버스정류장'] as const;

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const AUTO_CONFIRM_MS = DAY;
