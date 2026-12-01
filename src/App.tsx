import { useEffect, useRef, useState } from 'react';
import type { Action } from './domain/reduce';
import type { Notification, State } from './domain/types';
import { DAY } from './domain/config';
import { hhmm } from './format';
import { Guide } from './Guide';
import { DRIVER, VETERAN } from './domain/seed';
import { HOME, TABS, TAB_OF, PhoneProvider, loggedIn, loggedOut, targetMode, targetScreen, type Mode, type PhoneApi, type Session } from './phone';
import { SCREENS } from './screens';
import { useStore } from './store';
import { Icon } from './ui';

type Slot = 'main' | 'other';
interface Ui {
  main: Session;
  other: Session | null;
}

const UI_KEY = 'syuber:ui';
/** 저장된 화면이 지금 데이터에 없는 사용자·예약·운행을 가리키면 버린다 (데이터만 시드로 다시 시작된 경우) */
const valid = (s: State, x: Session | null | undefined): x is Session =>
  !!x?.stack?.length &&
  (!x.userId || !!s.users[x.userId]) &&
  x.stack.every((sc) => (!sc.p?.bookingId || !!s.bookings[sc.p.bookingId]) && (!sc.p?.rideId || !!s.rides[sc.p.rideId]));

const loadUi = (s: State): Ui => {
  try {
    const u = JSON.parse(localStorage.getItem(UI_KEY) ?? 'null') as Ui | null;
    if (valid(s, u?.main)) return { main: u!.main, other: valid(s, u!.other) ? u!.other : null };
  } catch {
    /* 기본값 사용 */
  }
  return { main: loggedOut(), other: null };
};

// 패널에서 계정을 고르면 차량이 있는 계정은 운전자 모드로 연다 (교수는 항상 운전자)
const defaultMode = (s: State, userId: string): Mode => (s.vehicles[userId] || s.users[userId]?.kind === 'staff' ? 'driver' : 'rider');

export default function App() {
  const { s, dispatch } = useStore();
  const [ui, setUi] = useState<Ui>(() => loadUi(s));
  const narrow = useNarrow();
  const [manual, setManual] = useSizeManual();
  const auto = useFit(ui.other ? 2 : 1, narrow);
  const fit = manual ?? auto;
  const [panelOpen, setPanelOpen] = useState(false);
  // 처음 접속한 브라우저에서는 안내를 한 번 보여 준다 (저장소를 못 쓰면 매번 보여 준다)
  const [guide, setGuide] = useState(() => {
    try {
      return !localStorage.getItem(GUIDE_KEY);
    } catch {
      return true;
    }
  });
  const closeGuide = () => {
    setGuide(false);
    try {
      localStorage.setItem(GUIDE_KEY, '1');
    } catch {
      /* 저장 불가 환경 */
    }
  };
  // 좁은 화면(모바일)에서는 폰이 세로로 쌓이므로 상대 폰이 나타나면 그쪽으로 스크롤한다
  useEffect(() => {
    if (narrow && ui.other) document.querySelector('.phone-wrap.other')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [narrow, !!ui.other]);
  const pending = useRef<{ origin: Slot | 'panel'; before: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(ui));
    } catch {
      /* 저장 불가 환경 */
    }
  }, [ui]);

  const setSession = (slot: Slot, f: (x: Session) => Session) =>
    setUi((u) => (slot === 'main' ? { ...u, main: f(u.main) } : u.other ? { ...u, other: f(u.other) } : u));

  const act = (origin: Slot | 'panel') => (a: Action) => {
    pending.current = { origin, before: s.notifications.length };
    dispatch(a);
  };

  // 상대 역할에게 할 일이 생기면 그 사용자의 폰에 해당 화면을 연다 (02 문서 §5).
  // 알림이 없는 액션도 상태는 바뀌므로 [s]마다 기록을 비워, 나중의 시간 경과 알림이 엉뚱한 조작으로 처리되지 않게 한다
  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const fresh = s.notifications.slice(p.before);
    if (fresh.length) setUi((u) => fresh.reduce((acc, n) => route(acc, n, p.origin), u));
  }, [s]);

  const api = (slot: Slot, session: Session): PhoneApi => {
    const set = (f: (x: Session) => Session) => setSession(slot, f);
    return {
      s,
      me: session.userId ? s.users[session.userId] ?? null : null,
      session,
      screen: session.stack[session.stack.length - 1],
      push: (id, p) => set((x) => ({ ...x, stack: [...x.stack, { id, p }] })),
      replace: (id, p) => set((x) => ({ ...x, stack: [...x.stack.slice(0, -1), { id, p }] })),
      back: () => set((x) => (x.stack.length > 1 ? { ...x, stack: x.stack.slice(0, -1) } : x)),
      tab: (id) => set((x) => ({ ...x, stack: [{ id }] })),
      setMode: (m) => set((x) => ({ ...x, mode: m, stack: [{ id: HOME[m] }] })),
      login: (userId, mode) => set(() => loggedIn(userId, mode)),
      logout: () => set(() => loggedOut()),
      act: act(slot),
    };
  };

  // 패널에 보일 계정: 운전자 카풀러1 · 포인트를 모은 기존 유저 · 시연 중 가입한 신규 유저(시드 id는 'u-'로 시작)
  const users = [s.users[DRIVER], s.users[VETERAN], ...Object.values(s.users).filter((u) => /^u\d+$/.test(u.id))].filter(Boolean);
  const tag = (id: string) => (id === DRIVER ? '운전자' : id === VETERAN ? '포인트 보유' : '신규');
  const pendingRegs = Object.values(s.registrations).filter((r) => r.status === 'pending');
  const held = Object.values(s.rides).filter((r) => r.status === 'held');
  const switchMain = (userId: string) =>
    setUi((u) => ({ ...u, main: userId ? loggedIn(userId, defaultMode(s, userId)) : loggedOut() }));
  const openOther = (userId: string) =>
    setUi((u) => ({ ...u, other: userId ? loggedIn(userId, defaultMode(s, userId)) : null }));

  return (
    <div className="app">
      <main className={`stage ${ui.other ? 'two' : ''}`}>
        <Phone api={api('main', ui.main)} label="주 폰" fit={fit} />
        {ui.other && <Phone api={api('other', ui.other)} label="상대 폰" other fit={fit} onClose={() => setUi((u) => ({ ...u, other: null }))} />}
      </main>

      {guide && <Guide narrow={narrow} onClose={closeGuide} />}
      <button className="panel-fab" onClick={() => setPanelOpen((o) => !o)} aria-expanded={panelOpen}>{panelOpen ? '닫기' : '시연 패널'}</button>
      {panelOpen && <div className="panel-bg" onClick={() => setPanelOpen(false)} />}
      <aside className={`panel ${panelOpen ? 'open' : ''}`} aria-label="시연 패널">
        <h2>시연 패널</h2>
        <p className="muted small">발표자용 · 앱 화면이 아님</p>

        <section>
          <button className="pbtn" onClick={() => { setPanelOpen(false); setGuide(true); }}>시연 안내 보기</button>
        </section>

        <section>
          <h3>폰 크기</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button className="pbtn" aria-label="폰 작게" onClick={() => setManual(fit - 0.05)} disabled={fit <= 0.3}>−</button>
            <span style={{ minWidth: 52, textAlign: 'center', fontWeight: 700 }}>{Math.round(fit * 100)}%</span>
            <button className="pbtn" aria-label="폰 크게" onClick={() => setManual(fit + 0.05)} disabled={fit >= 1}>+</button>
            <button className="pbtn" onClick={() => setManual(null)} disabled={manual === null}>자동</button>
          </div>
          <p className="muted small" style={{ marginTop: 4 }}>{narrow ? '화면에 맞춰 자동 조절돼요' : '작업 표시줄에 가리면 줄이세요 · 최대 100%'}</p>
        </section>

        <section>
          <h3>주 폰 계정</h3>
          <select aria-label="주 폰 계정" value={ui.main.userId ?? ''} onChange={(e) => switchMain(e.target.value)}>
            <option value="">로그아웃 (랜딩)</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nickname} · {tag(u.id)}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h3>상대 폰</h3>
          <select aria-label="상대 폰 계정" value={ui.other?.userId ?? ''} onChange={(e) => openOther(e.target.value)}>
            <option value="">닫힘</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nickname} · {tag(u.id)}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h3>차량 등록 검토 (관리자 대행)</h3>
          {pendingRegs.length === 0 && <p className="muted small">검토 대기 없음</p>}
          {pendingRegs.map((r) => (
            <div key={r.userId} className="held">
              <p className="small">{s.users[r.userId].nickname} · 등록 요청</p>
              <button className="pbtn" onClick={() => act('panel')({ type: 'reviewRegistration', userId: r.userId, approve: true })}>승인</button>
              <button className="pbtn" onClick={() => act('panel')({ type: 'reviewRegistration', userId: r.userId, approve: false })}>반려</button>
            </div>
          ))}
        </section>

        <section>
          <h3>예외 처리 (관리자 대행)</h3>
          <button className="pbtn" onClick={() => act('panel')({ type: 'tick', ms: DAY })}>24시간 지나게 하기</button>
          <p className="muted small" style={{ margin: '4px 0 8px' }}>도착 확인 무응답 → 자동 확인</p>
          {held.length === 0 && <p className="muted small">보류된 운행 없음</p>}
          {held.map((r) => (
            <div key={r.id} className="held">
              <p className="small">
                {s.users[r.driverId].nickname} · 학교→{r.terminal} {hhmm(r.departAt)}
              </p>
              <button className="pbtn" onClick={() => act('panel')({ type: 'resolveDispute', rideId: r.id, accept: true })}>
                실적 인정
              </button>
              <button className="pbtn" onClick={() => act('panel')({ type: 'resolveDispute', rideId: r.id, accept: false })}>
                불인정
              </button>
            </div>
          ))}
        </section>

        <section>
          <button
            className="pbtn danger"
            onClick={() => {
              if (!confirm('시연 데이터를 처음 상태로 되돌릴까요?')) return;
              dispatch({ type: 'reset', now: Date.now() });
              setUi({ main: loggedOut(), other: null });
            }}
          >
            초기화
          </button>
        </section>
      </aside>
    </div>
  );
}

/** 알림 1건을 보고 어느 폰에 어떤 화면을 띄울지 정한다 */
function route(u: Ui, n: Notification, origin: Slot | 'panel'): Ui {
  const screen = targetScreen(n.target);
  const mode = targetMode(n.target);
  const open = (x: Session): Session => {
    const top = x.stack[x.stack.length - 1];
    if (top.id === screen.id && JSON.stringify(top.p ?? {}) === JSON.stringify(screen.p ?? {})) return x;
    return x.mode === mode ? { ...x, stack: [...x.stack, screen] } : { ...x, mode, stack: [{ id: HOME[mode] }, screen] };
  };
  if (u.main.userId === n.userId) return origin === 'main' ? u : { ...u, main: open(u.main) };
  if (u.other?.userId === n.userId) return origin === 'other' ? u : { ...u, other: open(u.other) };
  // 다른 사람이 보고 있는 상대 폰은 빼앗지 않는다. 그 사용자는 알림(종)으로 확인
  return u.other ? u : { ...u, other: open(loggedIn(n.userId, mode)) };
}

/** 모바일처럼 좁은 화면인지 (패널을 아래에서 올라오는 시트로 바꾸는 기준. styles.css의 미디어 쿼리와 같은 값) */
function useNarrow() {
  const q = '(max-width: 760px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}

/**
 * 창에 맞춰 폰 전체를 같은 비율로 축소 (자동 크기).
 * PC 높이: 프레임 876px + 위 여백·라벨 44px + 작업 표시줄에 가릴 수 있는 아래 60px
 * PC 폭: 폰 n대(417px) + 사이 40px + 패널 260px · 좌우 여백 (창 분할로 좁아져도 겹치지 않게)
 * 모바일: 폰은 세로로 쌓이고 한 대가 화면 폭·높이에 들어오게 맞춘다
 */
function useFit(phones: number, narrow: boolean) {
  const calc = () =>
    narrow
      ? Math.min(1, (document.documentElement.clientWidth - 16) / 417, (window.innerHeight - 72) / 876)
      : Math.min(1, (window.innerHeight - 104) / 876, (window.innerWidth - 284 - 48 - (phones - 1) * 40) / (phones * 417));
  const [fit, setFit] = useState(calc);
  useEffect(() => {
    const on = () => setFit(calc());
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [phones, narrow]);
  return Math.max(0.3, fit);
}

const SIZE_KEY = 'syuber:size2';
const GUIDE_KEY = 'syuber:guide-seen';
/** 발표자가 패널에서 직접 정한 폰 크기 (실제 배율 0.3~1). null이면 창에 맞춘 자동 크기 */
function useSizeManual() {
  const [v, setV] = useState<number | null>(() => {
    try {
      const x = Number(localStorage.getItem(SIZE_KEY));
      return x >= 0.3 && x <= 1 ? x : null;
    } catch {
      return null;
    }
  });
  const set = (x: number | null) => {
    const y = x === null ? null : Math.round(Math.min(1, Math.max(0.3, x)) * 100) / 100;
    setV(y);
    try {
      if (y === null) localStorage.removeItem(SIZE_KEY);
      else localStorage.setItem(SIZE_KEY, String(y));
    } catch {
      /* 저장 불가 환경 */
    }
  };
  return [v, set] as const;
}

/** iOS 상태바 아이콘: 신호 · 와이파이 · 배터리 */
const StatusIcons = () => (
  <span className="icons" aria-hidden="true">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
      <rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" />
      <rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" />
    </svg>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
      <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.2A10.2 10.2 0 008 .5 10.2 10.2 0 00.8 3.4L2 4.6a8.5 8.5 0 016-2.4z" />
      <path d="M8 5.6c1.4 0 2.6.5 3.6 1.4l1.2-1.2A6.8 6.8 0 008 3.9a6.8 6.8 0 00-4.8 1.9L4.4 7c1-.9 2.2-1.4 3.6-1.4z" />
      <path d="M8 9.2l2.4-2.4a3.4 3.4 0 00-4.8 0z" transform="translate(0 2)" />
    </svg>
    <svg width="27" height="13" viewBox="0 0 27 13">
      <rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4" />
      <rect x="2" y="2" width="17" height="9" rx="2.4" fill="currentColor" />
      <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2z" fill="currentColor" opacity=".45" />
    </svg>
  </span>
);

function Phone({ api, label, other, onClose, fit }: { api: PhoneApi; label: string; other?: boolean; onClose?: () => void; fit: number }) {
  const { session, screen, s } = api;
  const needsLogin = !['C1', 'C2', 'C3'].includes(screen.id);
  const View = needsLogin && !api.me ? SCREENS.C1 : SCREENS[screen.id] ?? Missing;
  const tabs = TABS[session.mode];
  const activeTab = tabs.some((t) => t.id === screen.id) ? screen.id : TAB_OF[screen.id];
  const showTabs = !!api.me && !!activeTab;
  return (
    <div className={`phone-wrap ${other ? 'other' : ''}`}>
      <div className="phone-label">
        {label}
        {api.me && ` · ${api.me.nickname} (${session.mode === 'rider' ? '탑승자' : '운전자'})`}
        {onClose && (
          <button className="icon-btn small" onClick={onClose} aria-label="상대 폰 닫기">
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
      <div className="phone" style={{ zoom: fit }}>
        <span className="island" aria-hidden="true" />
        <div className="statusbar">
          <span className="time">{hhmm(s.now).replace(/^0/, '')}</span>
          <span />
          <StatusIcons />
        </div>
        <PhoneProvider api={api}>
          <div className="screen" key={session.stack.length + screen.id}>
            <View />
          </div>
          {showTabs && (
            <nav className="tabbar">
              {tabs.map((t) => (
                <button key={t.id} className={t.id === activeTab ? 'on' : ''} onClick={() => api.tab(t.id)}>
                  <Icon name={t.icon} size={26} stroke={1.8} />
                  <span>{t.label}</span>
                </button>
              ))}
            </nav>
          )}
        </PhoneProvider>
        <span className="home-indicator" aria-hidden="true" />
      </div>
    </div>
  );
}

const Missing = () => <p style={{ padding: 24 }}>준비 중인 화면</p>;
