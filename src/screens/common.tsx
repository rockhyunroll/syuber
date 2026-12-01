// 공통 화면 — 스토리보드 6~8쪽(시작·인증·홈·MY·고객센터), 13쪽(평가), 18쪽(예외)
import { useEffect, useState } from 'react';
import { ITEMS, N, REWARD, SUB_DAYS, SUB_PRICE } from '../domain/config';
import { balance, findUserByEmail, isSchoolEmail, isSubscribed, nicknameTaken, SCHOOL_DOMAIN } from '../domain/reduce';
import { bookingsOf, searchRides, seatsLeft } from '../domain/routes';
import { bookingBadge, hhmm, isActiveBooking, mdw, rideBadge, when, ymd, pts, won } from '../format';
import { usePhone } from '../phone';
import { BottomBar, Button, Card, Chip, Empty, Header, Icon, InfoRows, Person, Result, Timeline, Toggle } from '../ui';
import { latestRideOf, myBookings, useBooking } from './hooks';

// ---------- C1 랜딩 ----------
export function Landing() {
  const { push } = usePhone();
  const stops = ['학교', '화랑대', '태릉입구', '석계'];
  return (
    <>
      <div className="body" style={{ alignItems: 'center', justifyContent: 'center', gap: 18, textAlign: 'center' }}>
        <span className="home-top" style={{ padding: 0, height: 'auto' }}>
          <span className="logo" style={{ width: 78, height: 78, borderRadius: 22 }}><Icon name="car" size={44} /></span>
        </span>
        <p className="hero" style={{ fontSize: 30 }}>삼육대 카풀</p>
        <p className="sub" style={{ fontSize: 16, lineHeight: 1.6 }}>삼육대 구성원끼리<br />함께 타는 교내 카풀</p>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', width: '100%', padding: '36px 8px 0' }}>
          <span style={{ position: 'absolute', top: 46, left: 30, right: 30, height: 2, background: '#d5dbe5' }} />
          {stops.map((st, i) => (
            <span key={st} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, zIndex: 1, fontSize: 13, color: 'var(--sub)' }}>
              <span style={{ width: 20, height: 20, borderRadius: '50%', boxSizing: 'border-box', background: i === 0 ? 'var(--primary)' : '#fff', border: '3px solid var(--primary)' }} />
              {st}
            </span>
          ))}
        </div>
      </div>
      <div className="bottombar" style={{ borderTop: 0, background: 'none' }}>
        <Button onClick={() => push('C2')}>시작하기</Button>
        <p className="note">시작하면 <u>이용약관</u>과 <u>개인정보 안내</u>에<br />동의하게 돼요</p>
        <p className="note mobile-hint">시연 안내 · 오른쪽 아래 [시연 패널]에서<br />계정을 바꾸고 승인 등을 대신할 수 있어요</p>
      </div>
    </>
  );
}

// ---------- C2 삼육대 메일 인증 ----------
// 시연: 아이디만 입력하고(@syuin.ac.kr 고정), [인증번호 받기]를 누르면 인증된 것으로 처리한다
const CODE_TTL = 3 * 60_000;
export function MailAuth() {
  const { s, push, act } = usePhone();
  const [id, setId] = useState('');
  const [sent, setSent] = useState<{ code: string; at: number } | null>(null);
  const [nickname, setNickname] = useState('');
  const [err, setErr] = useState<{ field: 'email' | 'nick'; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const email = `${id.trim()}${SCHOOL_DOMAIN}`;
  const existing = sent ? findUserByEmail(s, email) : undefined;
  const left = sent ? Math.max(0, CODE_TTL - (now - sent.at)) : 0;

  const send = () => {
    if (!isSchoolEmail(email)) return setErr({ field: 'email', text: '메일 아이디를 확인해 주세요 (영문 · 숫자)' });
    setErr(null);
    setSent({ code: String(Math.floor(100000 + Math.random() * 900000)), at: Date.now() });
  };
  const submit = () => {
    if (!sent) return;
    if (!existing) {
      if (!nickname.trim()) return setErr({ field: 'nick', text: '닉네임을 입력해 주세요.' });
      if (nicknameTaken(s, nickname)) return setErr({ field: 'nick', text: '이미 쓰는 닉네임이에요. 다른 닉네임을 써 주세요.' });
      act({ type: 'signUp', email, nickname });
    }
    push('C3', { email: email.toLowerCase() });
  };
  const mmss = `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;

  return (
    <>
      <Header title="삼육대 메일 인증" />
      <div className="body">
        <p className="hero" style={{ fontSize: 24 }}>삼육대 메일로<br />구성원 인증을 해 주세요</p>
        <p className="label">삼육대 메일</p>
        <div className={`box ${err?.field === 'email' ? 'error' : ''}`} style={{ gap: 2 }}>
          <input
            aria-label="삼육대 메일 아이디"
            value={id}
            placeholder="abcd"
            autoCapitalize="off"
            onChange={(e) => { setId(e.target.value.split('@')[0].replace(/\s/g, '')); setErr(null); }}
            disabled={!!sent}
            style={{ flex: 'none', width: `${Math.max(4, id.length) + 0.5}ch` }}
          />
          <span className="muted" style={{ flex: 1 }}>{SCHOOL_DOMAIN}</span>
          <button className="addon" style={{ marginLeft: 8 }} onClick={sent ? () => setSent(null) : send} disabled={!sent && !id.trim()}>{sent ? '다시 입력' : '인증번호 받기'}</button>
        </div>
        {err?.field === 'email' ? <p className="err">{err.text}</p> : <p className="help">학번이 아닌 학교 메일로만 인증해요</p>}

        {sent && (
          <>
            <p className="label">인증번호</p>
            <div className="box">
              <span style={{ flex: 1 }}>{sent.code}</span>
              <span className="timer">{mmss}</span>
              <Chip tone="green">인증됨</Chip>
            </div>
            <p className="help"><span className="demo-tag">시연용</span>실제 메일 없이 인증된 것으로 처리해요</p>

            {existing ? (
              <p className="help">이미 가입한 메일이에요 ({existing.nickname}). 바로 시작해요</p>
            ) : (
              <>
                <p className="label">닉네임</p>
                <div className={`box ${err?.field === 'nick' ? 'error' : ''}`}>
                  <input aria-label="닉네임" value={nickname} maxLength={12} onChange={(e) => { setNickname(e.target.value); setErr(null); }} />
                  {err?.field === 'nick' && <span style={{ color: 'var(--red)', display: 'flex' }}><Icon name="alert" size={22} /></span>}
                </div>
                {err?.field === 'nick' && <p className="err">{err.text}</p>}
                <p className="help">다른 사람에게는 닉네임만 보여요</p>
              </>
            )}
          </>
        )}
      </div>
      <BottomBar>
        <Button onClick={submit} disabled={!sent}>인증하고 시작하기</Button>
      </BottomBar>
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
    if (!s.vehicles[user.id]) push(s.registrations[user.id] ? 'D1' : 'D0');
  };
  const Option = ({ icon, tint, title, desc, who, onClick, first }: { icon: string; tint: string; title: string; desc: string; who: string; onClick: () => void; first?: boolean }) => (
    <Card className={first ? 'selected' : ''} onClick={onClick}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span style={{ width: 52, height: 52, borderRadius: 14, background: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', color: icon === 'search' ? 'var(--primary)' : '#6d5bd0' }}>
          <Icon name={icon} size={28} />
        </span>
        <div style={{ flex: 1 }}>
          <p className="title">{title}</p>
          <p className="small sub">{desc}</p>
          <p className="tiny muted">{who}</p>
        </div>
        <span className="muted"><Icon name="chevron" size={22} /></span>
      </div>
    </Card>
  );
  return (
    <>
      <Header title="역할 선택" />
      <div className="body">
        <p className="hero">어떻게<br />이용하시겠어요?</p>
        {!staff && <Option first icon="search" tint="var(--primary-weak)" title="탑승자로 시작" desc="카풀을 찾고 신청해요" who="재학생" onClick={() => login(user.id, 'rider')} />}
        <Option first={staff} icon="car" tint="#efeafd" title="운전자로 시작" desc="내 차로 운행을 등록해요" who="재학생 · 교수" onClick={asDriver} />
        <div className="notice">역할은 홈에서 언제든 바꿀 수 있어요.<br />교수 · 교직원은 운전자로만 이용할 수 있어요.</div>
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
    <header className="home-top">
      <span className="logo"><Icon name="car" size={20} /></span>
      <h1>삼육대 카풀</h1>
      <button className="mode-btn" disabled={!student} onClick={() => setMode(session.mode === 'rider' ? 'driver' : 'rider')}>
        {session.mode === 'rider' ? '탑승자 모드' : '운전자 모드'} {student && <Icon name="down" size={18} />}
      </button>
      <button className="icon-btn" aria-label="알림" onClick={() => push('N')}>
        <Icon name="bell" size={26} />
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
  const next = searchRides(s, { date: s.now, from: s.now, viewerId: me!.id }).find((r) => seatsLeft(s, r) > 0);
  return (
    <>
      <HomeTop />
      <div className="body">
        <p className="hero">{me!.nickname}님,<br />오늘 어디까지 가세요?</p>

        <div className="blue-card">
          {next ? (
            <>
              <p className="t">오늘 {hhmm(next.departAt)} 출발 카풀이<br />{seatsLeft(s, next)}석 남았어요</p>
              <p className="s">{next.stops.join(' · ')} 노선</p>
            </>
          ) : (
            <>
              <p className="t">오늘 모집 중인 카풀이<br />아직 없어요</p>
              <p className="s">다른 날짜로 찾아볼 수 있어요</p>
            </>
          )}
          <button onClick={() => tab('P2')}>카풀 찾기</button>
        </div>

        {/* 구독 모델 추가 항목 — 시안의 카드 모양을 따른다 */}
        <Card onClick={() => push('P1')} label="구독">
          <div className="between">
            <div>
              <p className="small muted">탑승자 구독</p>
              <p className="title" style={{ fontSize: 17 }}>{active ? `${ymd(sub!.endAt)}까지 이용 중` : '구독하고 카풀 신청하기'}</p>
            </div>
            {active ? <Chip tone="green">구독 중</Chip> : <Chip tone="blue">월 {won(SUB_PRICE)}</Chip>}
          </div>
        </Card>

        <p className="label">바로가기</p>
        <div className="shortcuts">
          <button onClick={() => tab('P2')}><Icon name="search" />카풀 찾기</button>
          <button onClick={() => tab('P7')}><Icon name="calendar" />내 예약</button>
          <button onClick={() => tab('P8')}><Icon name="receipt" />이용 내역</button>
          <button onClick={() => push('C7')}><Icon name="help" />고객센터</button>
        </div>

        {booking && (
          <>
            <p className="label">오늘의 예약</p>
            <BookingCard id={booking.id} />
          </>
        )}
      </div>
    </>
  );
}

/** 오늘의 예약 카드 — 상태에 따라 버튼이 바뀐다 */
function BookingCard({ id }: { id: string }) {
  const { s, push } = usePhone();
  const { b, ride } = useBooking(id);
  const [label, tone] = bookingBadge(s, b);
  const v = s.vehicles[ride.driverId];
  const [text, to] =
    b.status === 'requested' ? ['신청 현황', 'P5'] : b.status === 'boarded' && ride.status === 'arrived' ? ['도착 확인', 'P9'] : b.status === 'disputed' ? ['처리 상태', 'X4'] : ['탑승 코드 보기', 'P6'];
  return (
    <Card>
      <div className="between">
        <Chip tone={tone}>{label}</Chip>
        <span className="small muted">{when(ride.departAt, s.now)} 출발</span>
      </div>
      <p className="title" style={{ marginTop: 6 }}>{b.pickup} → {b.dropoff}</p>
      <p className="small muted">{s.users[ride.driverId].nickname} · {v.color} {v.model}</p>
      <div className="between" style={{ borderTop: '1px solid var(--divider)', marginTop: 10, paddingTop: 14 }}>
        <b style={{ fontSize: 18 }}>구독 이용</b>
        <Button kind="outline" small style={{ width: 'auto', padding: '0 18px' }} onClick={() => push(to, { bookingId: id })}>{text}</Button>
      </div>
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

        <Card onClick={() => tab('D8')} label="포인트">
          <div className="between">
            <p style={{ fontSize: 17 }}>보유 포인트 <b style={{ fontSize: 19 }}>{pts(balance(s, me!.id))}</b></p>
            <Chip tone="green">실적 {k}/{N}</Chip>
          </div>
        </Card>

        <p className="label">바로가기</p>
        <div className="shortcuts">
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
  return (
    <Card>
      <div className="between">
        <Chip tone={tone}>{label}</Chip>
        <span className="small muted">{when(r.departAt, s.now)} 출발</span>
      </div>
      <p className="title" style={{ marginTop: 6 }}>학교 → {r.terminal}</p>
      <p className="small muted">확정 {conf}명 · 잔여 {seatsLeft(s, r)}석 / 총 {r.seatsOpen}석</p>
      {req > 0 && (
        <button className="alert-row" style={{ marginTop: 8 }} onClick={() => push('D5', { rideId: id })}>
          <span>새 탑승 신청 {req}건</span> <span>확인하기 ›</span>
        </button>
      )}
      <Button style={{ marginTop: 8 }} onClick={() => push(r.status === 'open' ? 'D6' : 'D7', { rideId: id })}>{r.status === 'open' ? '운행 진행' : '운행 화면'}</Button>
    </Card>
  );
}

// ---------- 알림 (시안 없음 — 목록 카드 패턴) ----------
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
              <p style={{ fontSize: 16, fontWeight: n.read ? 400 : 700 }}>{n.text}</p>
              <p className="tiny muted">{when(n.at, s.now)}</p>
            </Card>
          );
        })}
      </div>
    </>
  );
}

// ---------- C6 MY ----------
export function MyPage() {
  const { s, me, session, push, logout } = usePhone();
  const [alerts, setAlerts] = useState(true);
  const [msg, setMsg] = useState('');
  const sub = s.subscriptions[me!.id];
  const active = isSubscribed(s, me!.id);
  const leave = () =>
    setMsg(myBookings(s, me!.id).some(isActiveBooking) ? '진행 중인 예약이 있어 탈퇴할 수 없어요' : '시연 버전에서는 탈퇴를 지원하지 않아요');
  return (
    <>
      <Header title="MY" />
      <div className="body">
        <Card>
          <div className="person">
            <span className="avatar" style={{ width: 64, height: 64, borderRadius: 18, fontSize: 24 }}>{me!.nickname.slice(0, 1)}</span>
            <div>
              <p className="name" style={{ fontSize: 21, fontWeight: 800 }}>{me!.nickname}</p>
              <p style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <Chip tone="blue">{session.mode === 'rider' ? '탑승자 모드' : '운전자 모드'}</Chip>
                <Chip tone="gray">삼육대 메일 인증</Chip>
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="between" style={{ fontSize: 17 }}>
            <span>받은 평가</span>
            <span><b>긍정 {me!.up}</b> <span className="muted">·</span> 부정 {me!.down}</span>
          </div>
        </Card>
        <p className="label">설정</p>
        {/* 시안의 '계좌 정보' 자리 — 구독 모델이라 구독 관리로 바꿈 */}
        {me!.kind === 'student' ? (
          <Card onClick={() => push('P1')}>
            <div className="between">
              <div>
                <p style={{ fontSize: 17 }}>구독</p>
                <p className="small muted">{active ? `탑승자 구독 · ${ymd(sub!.endAt)}까지` : '미구독'}</p>
              </div>
              <b style={{ color: 'var(--primary)' }}>{active ? '관리' : '구독하기'}</b>
            </div>
          </Card>
        ) : (
          <Card onClick={() => push('D1')}>
            <div className="between"><p style={{ fontSize: 17 }}>차량 · 자격</p><b style={{ color: 'var(--primary)' }}>보기</b></div>
          </Card>
        )}
        <Card>
          <div className="between">
            <p style={{ fontSize: 17 }}>알림 설정</p>
            <Toggle on={alerts} onChange={setAlerts} label="알림 설정" />
          </div>
        </Card>
        <Card onClick={() => push('C7')}>
          <div className="between"><p style={{ fontSize: 17 }}>고객센터</p><span className="muted"><Icon name="chevron" size={20} /></span></div>
        </Card>
        <div className="between" style={{ padding: '4px 8px' }}>
          <button className="text-link" onClick={logout}>로그아웃</button>
          <button className="text-link" onClick={leave}>회원 탈퇴</button>
        </div>
        {msg && <p className="err">{msg}</p>}
      </div>
    </>
  );
}

// ---------- C7 고객센터 ----------
const NOTICES = [
  { t: '구독 · 리워드 방식으로 바뀌었어요', d: '12월 1일', body: '운행마다 요금을 결제하지 않아요. 탑승자는 구독으로 이용하고, 운전자는 완료 실적으로 포인트를 받아요.' },
  { t: '포인트 교환 안내', d: '12월 1일', body: '모은 포인트는 앱 안에서 기프티콘으로 교환해요.' },
];
const KINDS = ['노쇼', '분쟁', '구독', '기타'] as const;
export function Support() {
  const [kind, setKind] = useState<(typeof KINDS)[number]>('노쇼');
  const [sent, setSent] = useState<{ kind: string; at: number }[]>([]);
  const Fold = ({ title, date, children }: { title: string; date?: string; children: React.ReactNode }) => (
    <details className="card">
      <summary className="between">
        <span>
          <b style={{ fontSize: 17 }}>{title}</b>
          {date && <span className="tiny muted" style={{ display: 'block', marginTop: 4 }}>{date}</span>}
        </span>
        <span className="muted"><Icon name="down" size={22} /></span>
      </summary>
      <div className="small sub" style={{ marginTop: 10, lineHeight: 1.6 }}>{children}</div>
    </details>
  );
  return (
    <>
      <Header title="고객센터" />
      <div className="body">
        <p className="label">공지사항</p>
        {NOTICES.map((n) => <Fold key={n.t} title={n.t} date={n.d}>{n.body}</Fold>)}
        <p className="label">이용 안내</p>
        <Fold title="구독 · 리워드 · 취소와 노쇼">
          탑승자 구독 {won(SUB_PRICE)} / {SUB_DAYS}일 · 운전자 완료 운행 {N}회마다 {pts(REWARD)} · 기프티콘 {ITEMS.map((i) => pts(i.points)).join(' · ')}.<br />
          운행 완료는 탑승자 전원 도착 확인(24시간 무응답 시 자동). 이의제기가 있으면 관리자 결정까지 실적이 보류돼요.<br />
          출발 전에는 언제든 취소할 수 있고, 출발 때 탑승하지 않으면 노쇼로 기록돼요.<br />
          <span className="demo-tag">시연용</span>가격과 리워드 값은 발표용 예시예요.
        </Fold>
        <p className="label">문의 · 신고 접수</p>
        <div className="pills" role="radiogroup" aria-label="문의 유형">
          {KINDS.map((k) => (
            <button key={k} role="radio" aria-checked={k === kind} className={`pill ${k === kind ? 'on' : ''}`} style={{ fontWeight: 500 }} onClick={() => setKind(k)}>{k}</button>
          ))}
        </div>
        <Button onClick={() => setSent([{ kind, at: Date.now() }, ...sent])}>문의 접수</Button>
        {sent.map((x, i) => (
          <Card key={i}>
            <div className="between">
              <div>
                <b style={{ fontSize: 17 }}>접수 내역</b>
                <p className="small muted">{x.kind} 문의 · {mdw(x.at).split(' (')[0]}</p>
              </div>
              <Chip tone="yellow">접수</Chip>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

// ---------- 예외 X1~X4 (시안 18쪽) ----------
export function Ended() {
  const { tab } = usePhone();
  return (
    <>
      <Result icon="close" tone="gray" title="신청이 종료됐어요" desc={<>운전자가 신청을 거절했거나<br />응답 기한이 지났어요</>} />
      <BottomBar><Button onClick={() => tab('P2')}>다른 카풀 찾기</Button></BottomBar>
    </>
  );
}

export function Canceled() {
  const { screen, tab, s } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const byDriver = b.status === 'canceled_by_driver';
  return (
    <>
      <Result icon="check" tone="blue" title={byDriver ? '운전자가 운행을 취소했어요' : '예약을 취소했어요'} desc="구독 이용이라 따로 환불할 금액은 없어요">
        <InfoRows rows={[['운행', `${when(ride.departAt, s.now)} · 학교 → ${b.dropoff}`], ['상태', '취소 완료']]} />
      </Result>
      <BottomBar><Button onClick={() => tab('P7')}>내 예약으로</Button></BottomBar>
    </>
  );
}

export function NoShow() {
  const { tab } = usePhone();
  return (
    <>
      <Result icon="clock" tone="red" title="노쇼로 처리됐어요" desc={<>탑승 코드 인증이 확인되지 않았어요.<br />노쇼 기록이 남아요.</>} />
      <BottomBar><Button onClick={() => tab('C4')}>확인</Button></BottomBar>
    </>
  );
}

export function DisputeStatus() {
  const { screen, s, tab } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const done = ride.status === 'completed' || ride.status === 'void';
  const result = ride.status === 'completed' ? '실적 인정' : '실적 불인정';
  return (
    <>
      <Header title="이의 제기" />
      <div className="body">
        <Card>
          <Chip tone={done ? 'gray' : 'red'}>{done ? '검토 완료' : '실적 보류'}</Chip>
          <p className="title" style={{ fontSize: 21, marginTop: 4 }}>이의 제기를 접수했어요</p>
          <p className="small muted">검토하는 동안 운전자 실적이 보류돼요</p>
        </Card>
        <p className="label">진행 상황</p>
        <Timeline
          items={[
            { t: '접수 완료', s: `${when(ride.arrivedAt ?? s.now, s.now)} · ${b.disputeReason ?? ''}`, state: 'done' },
            { t: '관리자 검토', s: '증빙을 확인하고 있어요', state: done ? 'done' : 'now' },
            { t: done ? `결과: ${result}` : '실적 인정 또는 불인정 결정', s: '결과는 알림으로 알려드려요', state: done ? 'done' : undefined },
          ]}
        />
      </div>
      <BottomBar><Button kind="outline" onClick={() => tab('C4')}>확인</Button></BottomBar>
    </>
  );
}

// ---------- P10 상호 평가 (공통, 시안 13쪽) ----------
export function Rate() {
  const { screen, s, act, tab } = usePhone();
  const by = screen.p!.by as 'rider' | 'driver';
  const { b, ride } = useBooking(screen.p!.bookingId);
  const [v, setV] = useState<boolean | null>(null);
  const target = by === 'rider' ? s.users[ride.driverId] : s.users[b.riderId];
  const done = by === 'rider' ? b.riderRated : b.driverRated;
  const home = () => tab(by === 'rider' ? 'C4' : 'D8');
  const finish = (positive: boolean | null) => {
    act({ type: 'rate', bookingId: b.id, by, positive });
    home();
  };
  return (
    <>
      <Header title="상호 평가" />
      <div className="body">
        <Card>
          <Person name={target.nickname} extra={<span className="small muted">{by === 'rider' ? '운전자' : '탑승자'}</span>} sub={`${when(ride.departAt, s.now)} · 학교 → ${b.dropoff}`} />
        </Card>
        <p className="title" style={{ marginTop: 10 }}>이번 운행은 어땠나요?</p>
        {done ? (
          <p className="muted">이미 평가했어요</p>
        ) : (
          <div className="rate" role="radiogroup" aria-label="평가">
            <button role="radio" aria-checked={v === true} className={v === true ? 'on' : ''} onClick={() => setV(true)}><Icon name="up" size={34} stroke={1.8} />긍정</button>
            <button role="radio" aria-checked={v === false} className={v === false ? 'on' : ''} onClick={() => setV(false)}><Icon name="downvote" size={34} stroke={1.8} />부정</button>
          </div>
        )}
        <p className="tiny muted center">평가는 상대방의 프로필에 긍정 · 부정 수로만 반영돼요</p>
      </div>
      <BottomBar>
        <Button disabled={v === null || done} onClick={() => finish(v)}>제출</Button>
        <Button kind="link" onClick={() => (done ? home() : finish(null))}>건너뛰기</Button>
      </BottomBar>
    </>
  );
}
