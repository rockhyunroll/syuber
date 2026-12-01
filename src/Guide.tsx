import { useEffect, useRef } from 'react';

/** 처음 접속했을 때 한 번 보여 주는 시연 안내. 패널의 [시연 안내 보기]로 다시 열 수 있다 */
export function Guide({ narrow, onClose }: { narrow: boolean; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  const panel = narrow ? '오른쪽 아래 [시연 패널] 버튼' : '오른쪽 시연 패널';
  return (
    <div className="guide-bg" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="guide" role="dialog" aria-modal="true" aria-label="시연 안내" onClick={(e) => e.stopPropagation()}>
        <p className="guide-eyebrow">시연용 앱</p>
        <h2>삼육대 카풀을 체험해 보세요</h2>
        <p className="guide-lead">가상 데이터로 카풀의 전체 흐름을 눌러 볼 수 있어요. 결제 · 기프티콘 · 차량 인식은 모두 가상이에요.</p>
        <ol>
          <li><b>가입하기</b>폰 화면에서 [시작하기] → 학교 메일 ID(새 ID면 아무거나) → 닉네임을 넣고 탑승자 또는 운전자로 시작해요.</li>
          <li><b>탑승자</b>구독하고 카풀을 찾아 신청해요. 수락되면 4자리 탑승 코드가 나와요.</li>
          <li><b>운전자</b>차량을 등록하고 운행을 올려요. 신청을 수락하고 코드를 확인해 운행을 마치면 포인트가 쌓여요.</li>
          <li><b>상대 폰</b>상대 역할이 필요할 때 폰이 한 대 더 나타나요{narrow ? ' (아래로 쌓여요)' : ' (옆에 나란히 보여요)'}.</li>
          <li><b>시연 패널</b>{panel}에서 계정을 바꾸고, 차량 등록 승인과 초기화를 해요.</li>
        </ol>
        <p className="guide-tip"><b>빠르게 보려면</b> 시연 패널에서 <u>카풀러1</u>(운전자)이나 <u>기존 유저</u>(10,000P 보유)를 고르면 가입 없이 바로 시작해요.</p>
        <p className="guide-note">입력한 데이터는 이 브라우저에만 저장돼요.</p>
        <button ref={ref} className="guide-btn" onClick={onClose}>시작하기</button>
      </div>
    </div>
  );
}
