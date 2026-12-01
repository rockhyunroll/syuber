import { useEffect, useState } from 'react';
import { ITEMS, N, REWARD, SUB_DAYS, SUB_PRICE } from '../domain/config';
import { balance, findUserByEmail, isSchoolEmail, isSubscribed, nicknameTaken, SCHOOL_DOMAIN } from '../domain/reduce';
import { bookingsOf, seatsLeft } from '../domain/routes';
import { bookingBadge, isActiveBooking, rideBadge, when, ymd, pts, won } from '../format';
import { usePhone } from '../phone';
import { Avatar, Button, Card, Chip, Empty, Footer, Header, Icon, Row, Choice } from '../ui';
import { latestRideOf, myBookings, useBooking } from './hooks';

// ---------- C1 랜딩 ----------
export function Landing() {
  const { push } = usePhone();
  return (
    <div className="body" style={{ justifyContent: 'center', gap: 20 }}>
      <span className="avatar" style={{ width: 72, height: 72, borderRadius: 22, background: 'var(--primary)', color: '#fff' }}>
        <Icon name="car" size={36} />
      </span>
      <div>
        <p className="hero">삼육대 카풀</p>
        <p className="muted">학교 구성원 간 안전하고 간편한 카풀 매칭</p>
      </div>
      <Card>
        <p className="small muted">학교에서 출발하는 노선</p>
        <p className="title">학교 → 화랑대 · 태릉입구 · 석계</p>
        <p className="title">학교 → 공릉 · 먹골 · 별내</p>
      </Card>
      <Footer>
        <Button onClick={() => push('C2')}>시작하기</Button>
        <p className="small muted" style={{ textAlign: 'center' }}>
          시작하면 이용약관 · 개인정보 처리방침에 동의한 것으로 봅니다
        </p>
      </Footer>
    </div>
  );
}

// ---------- C2 삼육대 메일 인증 ----------
const CODE_TTL = 3 * 60_000;
export function MailAuth() {
  const { s, push, act } = usePhone();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<{ code: string; at: number } | null>(null);
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [err, setErr] = useState('');
  const existing = sent ? findUserByEmail(s, email) : undefined;

  const send = () => {
    if (!isSchoolEmail(email)) return setErr(`${SCHOOL_DOMAIN} 주소만 사용할 수 있어요`);
    setErr('');
    setCode('');
    setSent({ code: String(Math.floor(100000 + Math.random() * 900000)), at: Date.now() });
  };
  const verify = () => {
    if (!sent) return;
    if (Date.now() - sent.at > CODE_TTL) return setErr('인증번호가 만료되었어요. 다시 받아 주세요');
    if (code !== sent.code) return setErr('인증번호가 일치하지 않아요');
    if (!existing) {
      if (!nickname.trim()) return setErr('닉네임을 입력해 주세요');
      if (nicknameTaken(s, nickname)) return setErr('이미 사용 중인 닉네임이에요');
      act({ type: 'signUp', email, nickname });
    }
    push('C3', { email: email.trim().toLowerCase() });
  };

  return (
    <>
      <Header title="삼육대 메일 인증" />
      <div className="body">
        <p className="muted">학번 대신 학교 메일로 구성원임을 확인해요</p>
        <label className="field">
          삼육대 메일
          <input type="email" value={email} placeholder={`example${SCHOOL_DOMAIN}`} onChange={(e) => setEmail(e.target.value)} disabled={!!sent} />
        </label>
        {!sent && <Button kind="secondary" onClick={send}>인증번호 받기</Button>}
        {sent && (
          <>
            <div className="notice">
              <span className="demo-tag">시연용</span> 실제 메일은 보내지 않아요. 인증번호: <b>{sent.code}</b>
            </div>
            <label className="field">
              인증번호 6자리 (3분 안에 입력)
              <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            </label>
            {existing ? (
              <p className="small muted">이미 가입한 메일이에요 ({existing.nickname}). 인증하면 바로 시작해요</p>
            ) : (
              <label className="field">
                닉네임 (다른 사람에게는 닉네임만 보여요)
                <input value={nickname} maxLength={12} onChange={(e) => setNickname(e.target.value)} />
              </label>
            )}
            <Button kind="ghost" onClick={() => setSent(null)}>메일 다시 입력</Button>
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      {sent && (
        <Footer>
          <Button onClick={verify} disabled={code.length !== 6}>인증하고 시작하기</Button>
        </Footer>
      )}
    </>
  );
}

// ---------- C3 역할 선택 ----------
export function RoleSelect() {
  const { s, screen, login, push } = usePhone();
  const user = findUserByEmail(s, screen.p?.email ?? '');
  if (!user) return <Empty text="계정을 찾을 수 없어요" />;
  const staff = user.kind === 'staff';
  const asDriver = () => {
    login(user.id, 'driver');
    if (!s.vehicles[user.id]) push('D1');
  };
  return (
    <>
      <Header title="역할 선택" />
      <div className="body">
        <p className="hero">{user.nickname}님,<br />어떻게 이용할까요?</p>
        {!staff && (
          <Card onClick={() => login(user.id, 'rider')}>
            <p className="title">탑승자로 시작</p>
            <p className="muted small">카풀을 찾고 신청해요 (구독 이용)</p>
          </Card>
        )}
        <Card onClick={asDriver}>
          <p className="title">운전자로 시작</p>
          <p className="muted small">운행을 등록하고, 완료 실적으로 포인트를 받아요</p>
        </Card>
        <p className="small muted">역할은 홈에서 언제든 전환해요. 교수 · 교직원은 운전자로만 이용해요.</p>
      </div>
    </>
  );
}

// ---------- 홈 공통 상단 ----------
function HomeTop() {
  const { s, me, session, setMode, push } = usePhone();
  const unread = s.notifications.some((n) => n.userId === me!.id && !n.read);
  const student = me!.kind === 'student';
  return (
    <header className="hdr" style={{ paddingLeft: 20 }}>
      <span className="avatar" style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--primary)', color: '#fff' }}>
        <Icon name="car" size={18} />
      </span>
      <h1 style={{ fontSize: 18 }}>삼육대 카풀</h1>
      {student ? (
        <button className="mode-btn" onClick={() => setMode(session.mode === 'rider' ? 'driver' : 'rider')}>
          {session.mode === 'rider' ? '탑승자 모드' : '운전자 모드'} ⇄
        </button>
      ) : (
        <span className="mode-btn">운전자 전용</span>
      )}
      <button className="icon-btn" aria-label="알림" onClick={() => push('N')}>
        <Icon name="bell" />
        {unread && <span className="dot" />}
      </button>
    </header>
  );
}

// ---------- C4 홈 – 탑승자 ----------
export function RiderHome() {
  const { s, me, push, tab } = usePhone();
  const sub = s.subscriptions[me!.id];
  const active = isSubscribed(s, me!.id);
  const booking = myBookings(s, me!.id).find(isActiveBooking);
  const upcoming = Object.values(s.rides).filter((r) => r.status === 'open' && r.departAt > s.now && r.driverId !== me!.id && seatsLeft(s, r) > 0);
  return (
    <>
      <HomeTop />
      <div className="body">
        <p className="hero">{me!.nickname}님,<br />오늘 어디까지 가세요?</p>

        <Card className={active ? '' : 'celebrate'} onClick={() => push('P1')}>
          <div className="between">
            <Chip tone={active ? 'green' : 'gray'}>{active ? '구독 중' : '미구독'}</Chip>
            <Icon name="chevron" size={18} />
          </div>
          {active ? (
            <p className="title">{ymd(sub!.endAt)}까지 카풀 무제한 신청</p>
          ) : (
            <>
              <p className="title">구독하고 카풀 신청하기</p>
              <p className="small muted">월 {won(SUB_PRICE)} · 운행마다 내는 요금 없음</p>
            </>
          )}
        </Card>

        {booking && <BookingCard id={booking.id} />}

        <Card onClick={() => tab('P2')}>
          <p className="small muted">곧 출발하는 카풀</p>
          <p className="title">{upcoming.length ? `${upcoming.length}개 운행 · 좌석 남음` : '지금은 모집 중인 운행이 없어요'}</p>
        </Card>

        <p className="section-title">바로가기</p>
        <div className="grid4">
          <button onClick={() => tab('P2')}><Icon name="search" />카풀 찾기</button>
          <button onClick={() => tab('P7')}><Icon name="ticket" />내 예약</button>
          <button onClick={() => tab('P8')}><Icon name="list" />이용 내역</button>
          <button onClick={() => push('C7')}><Icon name="user" />고객센터</button>
        </div>
      </div>
    </>
  );
}

/** 오늘의 예약 카드 — 상태에 따라 버튼이 바뀐다 */
function BookingCard({ id }: { id: string }) {
  const { s, push } = usePhone();
  const { b, ride } = useBooking(id);
  const [label, tone] = bookingBadge(s, b);
  const btn =
    b.status === 'requested' ? ['신청 현황', 'P5'] : b.status === 'boarded' && ride.status === 'arrived' ? ['도착 확인', 'P9'] : b.status === 'disputed' ? ['처리 상태', 'X4'] : ['탑승 코드 보기', 'P6'];
  return (
    <Card>
      <div className="between">
        <Chip tone={tone}>{label}</Chip>
        <span className="small muted">{when(ride.departAt, s.now)} 출발</span>
      </div>
      <p className="title">학교 → {b.dropoff}</p>
      <p className="small muted">승차 {b.pickup} · 운전자 {s.users[ride.driverId].nickname}</p>
      <Button onClick={() => push(btn[1], { bookingId: id })}>{btn[0]}</Button>
    </Card>
  );
}

// ---------- C5 홈 – 운전자 ----------
export function DriverHome() {
  const { s, me, push, tab } = usePhone();
  const v = s.vehicles[me!.id];
  const ride = latestRideOf(s, me!.id, ['open', 'in_progress', 'arrived', 'held']);
  const n = s.completedRides[me!.id] ?? 0;
  const k = n > 0 && n % N === 0 ? N : n % N;
  return (
    <>
      <HomeTop />
      <div className="body">
        <p className="hero">{me!.nickname}님,<br />{ride ? '오늘 운행이 있어요' : '운행을 등록해 볼까요?'}</p>
        {!v && (
          <Card onClick={() => push('D1')}>
            <Chip tone="red">미등록</Chip>
            <p className="title">차량 · 자격 등록이 필요해요</p>
          </Card>
        )}
        {ride && <RideCard id={ride.id} />}

        <Card onClick={() => tab('D8')}>
          <div className="between">
            <span className="small muted">완료 운행 실적</span>
            <b>{k}/{N}</b>
          </div>
          <div className="progress"><i style={{ width: `${(k / N) * 100}%` }} /></div>
          <div className="between">
            <span className="small muted">{N}회마다 {pts(REWARD)}</span>
            <span className="title">{pts(balance(s, me!.id))}</span>
          </div>
        </Card>

        <p className="section-title">바로가기</p>
        <div className="grid4">
          <button onClick={() => tab('D2')}><Icon name="plus" />운행 등록</button>
          <button onClick={() => tab('D5')}><Icon name="inbox" />신청 관리</button>
          <button onClick={() => tab('D8')}><Icon name="point" />포인트</button>
          <button onClick={() => push('D1')}><Icon name="car" />차량·자격</button>
        </div>
      </div>
    </>
  );
}

function RideCard({ id }: { id: string }) {
  const { s, push } = usePhone();
  const r = s.rides[id];
  const bs = bookingsOf(s, id);
  const req = bs.filter((b) => b.status === 'requested').length;
  const conf = bs.filter((b) => ['confirmed', 'boarded'].includes(b.status)).length;
  const [label, tone] = rideBadge(s, r);
  const next = r.status === 'open' ? 'D6' : 'D7';
  return (
    <Card>
      <div className="between">
        <Chip tone={tone}>{label}</Chip>
        <span className="small muted">{when(r.departAt, s.now)} 출발</span>
      </div>
      <p className="title">학교 → {r.terminal}</p>
      <p className="small muted">확정 {conf}명 · 잔여 {seatsLeft(s, r)}석 / 총 {r.seatsOpen}석</p>
      {req > 0 && (
        <button className="notice warn between" style={{ border: 0, width: '100%' }} onClick={() => push('D5', { rideId: id })}>
          <b>새 탑승 신청 {req}건</b> <span>확인하기 ›</span>
        </button>
      )}
      <Button onClick={() => push(next, { rideId: id })}>{r.status === 'open' ? '운행 진행' : '운행 화면'}</Button>
    </Card>
  );
}

// ---------- 알림 ----------
export function Notifications() {
  const { s, me, act, push } = usePhone();
  const list = s.notifications.filter((n) => n.userId === me!.id).reverse();
  useEffect(() => {
    if (list.some((n) => !n.read)) act({ type: 'readNotifications', userId: me!.id });
  }, []);
  return (
    <>
      <Header title="알림" />
      <div className="body">
        {list.length === 0 && <Empty text="받은 알림이 없어요" />}
        {list.map((n) => {
          const { screen, ...p } = n.target;
          return (
            <Card key={n.id} onClick={() => push(screen, p as Record<string, string>)}>
              <p style={{ fontWeight: n.read ? 400 : 700 }}>{n.text}</p>
              <p className="small muted">{when(n.at, s.now)}</p>
            </Card>
          );
        })}
      </div>
    </>
  );
}

// ---------- C6 마이페이지 ----------
export function MyPage() {
  const { s, me, session, push, logout } = usePhone();
  const [alerts, setAlerts] = useState({ 신청: true, 수락: true, 출발: true, 도착: true });
  const [msg, setMsg] = useState('');
  const sub = s.subscriptions[me!.id];
  const active = isSubscribed(s, me!.id);
  const leave = () =>
    setMsg(myBookings(s, me!.id).some(isActiveBooking) ? '진행 중인 예약이 있어 탈퇴할 수 없어요' : '시연 버전에서는 탈퇴를 지원하지 않아요');
  return (
    <>
      <Header title="마이페이지" />
      <div className="body">
        <Card>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Avatar name={me!.nickname} />
            <div>
              <p className="title">{me!.nickname}</p>
              <p className="small muted">{session.mode === 'rider' ? '탑승자' : '운전자'} · {me!.email} <Chip tone="green">인증됨</Chip></p>
            </div>
          </div>
        </Card>
        <Card>
          <Row k="받은 평가" v={`👍 ${me!.up} · 👎 ${me!.down}`} />
          <Row k="노쇼 기록" v={`${me!.noShowCount}회`} />
        </Card>
        {me!.kind === 'student' && (
          <Card onClick={() => push('P1')}>
            <Row k="구독" v={active ? `이용 중 · ${ymd(sub!.endAt)}까지` : '미구독'} />
          </Card>
        )}
        {session.mode === 'driver' && (
          <Card onClick={() => push('D1')}>
            <Row k="차량 · 자격" v={s.vehicles[me!.id] ? '승인' : '미등록'} />
          </Card>
        )}
        <Card>
          <p className="section-title" style={{ marginTop: 0 }}>알림 설정</p>
          {Object.entries(alerts).map(([k, on]) => (
            <label key={k} className="row">
              <span>{k} 알림</span>
              <input type="checkbox" checked={on} onChange={() => setAlerts({ ...alerts, [k]: !on })} />
            </label>
          ))}
        </Card>
        <Card onClick={() => push('C7')}>
          <Row k="고객센터" v="공지 · 이용 안내 ›" />
        </Card>
        <Button kind="secondary" onClick={logout}>로그아웃</Button>
        <Button kind="ghost" onClick={leave}>회원 탈퇴</Button>
        {msg && <p className="err">{msg}</p>}
      </div>
    </>
  );
}

// ---------- C7 고객센터 ----------
export function Support() {
  return (
    <>
      <Header title="고객센터" />
      <div className="body">
        <p className="section-title">공지사항</p>
        <Card>
          <details>
            <summary><b>구독 · 리워드 방식으로 바뀌었어요</b></summary>
            <p className="small muted" style={{ marginTop: 8 }}>운행마다 요금을 결제하지 않아요. 탑승자는 구독으로 이용하고, 운전자는 완료 실적으로 포인트를 받아요.</p>
          </details>
        </Card>
        <p className="section-title">이용 안내</p>
        <Card>
          <Row k="탑승자 구독" v={`${won(SUB_PRICE)} / ${SUB_DAYS}일`} />
          <Row k="운전자 리워드" v={`완료 운행 ${N}회마다 ${pts(REWARD)}`} />
          <Row k="기프티콘" v={ITEMS.map((i) => pts(i.points)).join(' · ')} />
          <p className="small muted">운행 완료 = 탑승자 전원 도착 확인(24시간 무응답 시 자동 확인). 이의제기가 있으면 관리자 결정까지 실적이 보류돼요.</p>
        </Card>
        <Card>
          <p className="section-title" style={{ marginTop: 0 }}>취소 · 노쇼 규정</p>
          <p className="small muted">출발 전에는 언제든 취소할 수 있어요. 출발 때 탑승하지 않으면 노쇼로 기록되고 프로필에 표시돼요.</p>
        </Card>
        <p className="small muted"><span className="demo-tag">시연용</span> 구독 가격과 리워드 값은 발표용 예시이며, 문의 · 신고 접수는 MVP에서 제외했어요.</p>
      </div>
    </>
  );
}

// ---------- 예외 X1~X4 ----------
export function Ended() {
  const { screen, tab, s } = usePhone();
  const { b } = useBooking(screen.p!.bookingId);
  const reason = b.status === 'rejected' ? '운전자가 신청을 거절했어요' : b.status === 'withdrawn' ? '신청을 취소했어요' : '응답 기한이 지나 신청이 끝났어요';
  return (
    <>
      <Header title="신청 종료" />
      <div className="body">
        <Chip tone="gray">{bookingBadge(s, b)[0]}</Chip>
        <p className="hero">{reason}</p>
        <p className="muted">학교 → {b.dropoff} · 승차 {b.pickup}</p>
      </div>
      <Footer><Button onClick={() => tab('P2')}>다른 카풀 찾기</Button></Footer>
    </>
  );
}

export function Canceled() {
  const { screen, tab, s } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  return (
    <>
      <Header title="예약 취소" />
      <div className="body">
        <Chip tone="gray">{bookingBadge(s, b)[0]}</Chip>
        <p className="hero">{b.status === 'canceled_by_driver' ? '운전자가 운행을 취소했어요' : '예약을 취소했어요'}</p>
        <Card>
          <Row k="운행" v={`${when(ride.departAt, s.now)} · 학교 → ${b.dropoff}`} />
          <Row k="처리 상태" v="취소 완료" />
        </Card>
        <p className="small muted">구독 이용이라 따로 환불할 금액은 없어요.</p>
      </div>
      <Footer><Button onClick={() => tab('P7')}>내 예약으로</Button></Footer>
    </>
  );
}

export function NoShow() {
  const { screen, me, tab } = usePhone();
  const { b } = useBooking(screen.p!.bookingId);
  return (
    <>
      <Header title="탑승 실패 · 노쇼" />
      <div className="body">
        <Chip tone="red">노쇼</Chip>
        <p className="hero">출발 때 탑승이 확인되지 않았어요</p>
        <Card>
          <Row k="운행" v={`학교 → ${b.dropoff}`} />
          <Row k="누적 노쇼" v={`${me!.noShowCount}회`} />
        </Card>
        <p className="small muted">노쇼 기록은 프로필에 표시돼요. 이의가 있으면 고객센터로 문의해 주세요.</p>
      </div>
      <Footer><Button onClick={() => tab('C4')}>홈으로</Button></Footer>
    </>
  );
}

export function DisputeStatus() {
  const { screen, s, tab } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const done = ride.status === 'completed' || ride.status === 'void';
  const result = ride.status === 'completed' ? '실적 인정' : ride.status === 'void' ? '실적 불인정' : '';
  return (
    <>
      <Header title="이의제기 · 실적 보류" />
      <div className="body">
        <div className="steps">
          <span className="on">접수</span>
          <span className={!done ? 'on' : ''}>관리자 검토</span>
          <span className={done ? 'on' : ''}>결과</span>
        </div>
        <Card>
          <Row k="사유" v={b.disputeReason ?? '-'} />
          <Row k="운행" v={`${when(ride.departAt, s.now)} · 학교 → ${b.dropoff}`} />
          <Row k="상태" v={done ? result : '검토 중 (운전자 실적 보류)'} />
        </Card>
        <p className="small muted">결과는 알림으로 알려 드려요.</p>
      </div>
      <Footer><Button onClick={() => tab('C4')}>홈으로</Button></Footer>
    </>
  );
}

// ---------- P10 상호 평가 (공통) ----------
export function Rate() {
  const { screen, s, act, tab } = usePhone();
  const by = screen.p!.by as 'rider' | 'driver';
  const { b, ride } = useBooking(screen.p!.bookingId);
  const [v, setV] = useState<'긍정' | '부정' | null>(null);
  const target = by === 'rider' ? s.users[ride.driverId] : s.users[b.riderId];
  const done = by === 'rider' ? b.riderRated : b.driverRated;
  const finish = (positive: boolean | null) => {
    act({ type: 'rate', bookingId: b.id, by, positive });
    tab(by === 'rider' ? 'C4' : 'D8');
  };
  return (
    <>
      <Header title="상호 평가" />
      <div className="body">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Avatar name={target.nickname} />
          <p className="title">{target.nickname}님과의 카풀은 어땠나요?</p>
        </div>
        {done ? <p className="muted">이미 평가했어요</p> : <Choice label="평가" options={['긍정', '부정'] as const} value={v} onChange={setV} />}
        <p className="small muted">상대 프로필에는 긍정 · 부정 수로만 반영돼요.</p>
      </div>
      <Footer>
        <Button disabled={!v || done} onClick={() => finish(v === '긍정')}>제출</Button>
        <Button kind="ghost" onClick={() => (done ? tab(by === 'rider' ? 'C4' : 'D8') : finish(null))}>건너뛰기</Button>
      </Footer>
    </>
  );
}

