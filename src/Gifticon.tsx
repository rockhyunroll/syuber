/** 시연용 기프티콘 그림. 매머드커피 로고·사진은 쓰지 않고 직접 그린 커피잔과 글자만 쓴다 */
export const CupArt = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M24 8c-3 3 3 5 0 9M32 6c-3 3 3 6 0 11M40 8c-3 3 3 5 0 9" fill="none" stroke="#c9a27a" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M12 24h34v12a14 14 0 01-14 14h-6a14 14 0 01-14-14z" fill="#fff" stroke="#5b3a29" strokeWidth="3" strokeLinejoin="round" />
    <path d="M46 28h4a6 6 0 010 12h-5" fill="none" stroke="#5b3a29" strokeWidth="3" strokeLinecap="round" />
    <path d="M17 29h24v4a8 8 0 01-8 8h-8a8 8 0 01-8-8z" fill="#8a5a3c" />
    <path d="M8 55h42" stroke="#5b3a29" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/** 목록용 작은 썸네일 */
export const GiftThumb = () => (
  <span className="gift-thumb"><CupArt /></span>
);

/** 보관함용 큰 카드. code가 있으면 바코드 모양과 함께 보여 준다 */
export function Gifticon({ name, points, code }: { name: string; points: number; code: string }) {
  return (
    <div className="gift" role="img" aria-label={`${name} ${code}`}>
      <span className="gift-demo">시연용</span>
      <div className="gift-top">
        <div className="gift-cup"><CupArt /></div>
        <div>
          <p className="gift-brand">매머드커피</p>
          <p className="gift-amount">{points.toLocaleString()}<small>원권</small></p>
        </div>
      </div>
      <div className="gift-bar" aria-hidden="true" />
      <p className="gift-code">{code}</p>
    </div>
  );
}
