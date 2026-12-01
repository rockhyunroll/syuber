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

/** 시연용 등록증 인식 결과 (시안 14쪽). 실제 촬영·OCR은 하지 않는다 */
export const REG_SAMPLE = { plate: '12가 3456', model: '아반떼', color: '흰색', seats: 3 };
export const REJECT_REASON = '보험 증빙 사진이 흐려서 확인할 수 없어요. 선명한 사진으로 다시 올려 주세요.';
