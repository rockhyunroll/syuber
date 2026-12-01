import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { Tone } from './format';
import { HOME, TABS, usePhone } from './phone';

const PATHS: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h4',
  help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  plus: 'M12 5v14M5 12h14',
  inbox: 'M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5',
  point: 'M12 3a9 9 0 100 18 9 9 0 000-18zM10 16V8h3a2.5 2.5 0 010 5h-3',
  car: 'M5 16v-5l2-5h10l2 5v5M5 16h14M5 16v2M19 16v2M5 11h14M8 13.5h.01M16 13.5h.01',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0',
  check: 'M5 12l5 5 9-10',
  close: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v5M12 16h.01',
  up: 'M7 11v9H4v-9zM7 11l4-8c1.5 0 2.5 1 2.2 2.6L12.5 9H18a2 2 0 012 2.3l-1.3 7A2 2 0 0116.7 20H7',
  downvote: 'M17 13V4h3v9zM17 13l-4 8c-1.5 0-2.5-1-2.2-2.6L11.5 15H6a2 2 0 01-2-2.3l1.3-7A2 2 0 017.3 4H17',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 100 6 3 3 0 000-6z',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  bank: 'M3 9l9-5 9 5M5 9v9M9 9v9M15 9v9M19 9v9M3 20h18',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 7a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
};

export const Icon = ({ name, size = 24, stroke = 2 }: { name: string; size?: number; stroke?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

/** 시안 헤더: 뒤로(쌓인 화면이 있을 때) + 제목 */
export function Header({ title, right }: { title: string; right?: ReactNode }) {
  const { back, tab, session, screen } = usePhone();
  // 시안: 홈과 MY를 뺀 탭 첫 화면에도 '<'가 있고, 누르면 홈으로 간다
  const tabRoot = session.stack.length === 1 && TABS[session.mode].some((t) => t.id === screen.id) && screen.id !== HOME[session.mode] && screen.id !== 'C6';
  const canBack = session.stack.length > 1 || tabRoot;
  return (
    <header className={`hdr ${canBack ? '' : 'plain'}`}>
      {canBack && (
        <button className="icon-btn" onClick={tabRoot ? () => tab(HOME[session.mode]) : back} aria-label="뒤로">
          <Icon name="back" size={26} />
        </button>
      )}
      <h1>{title}</h1>
      {right}
    </header>
  );
}

/** 화면 아래 흰 바 (탭바가 없는 화면의 주 버튼 자리) */
export const BottomBar = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <div className="bottombar">
    {children}
    {note && <p className="note">{note}</p>}
  </div>
);

export const Card = ({ children, className = '', onClick, label }: { children: ReactNode; className?: string; onClick?: () => void; label?: string }) =>
  onClick ? (
    <button className={`card ${className}`} onClick={onClick} aria-label={label}>
      {children}
    </button>
  ) : (
    <div className={`card ${className}`}>{children}</div>
  );

export const Chip = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`chip ${tone}`}>{children}</span>;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'outline' | 'danger' | 'link'; small?: boolean };
export const Button = ({ kind = 'primary', small, className = '', ...rest }: BtnProps) => (
  <button className={`btn ${kind} ${small ? 'small' : ''} ${className}`} {...rest} />
);

/** 회색 라벨 · 굵은 값, 구분선이 있는 정보 카드 */
export const InfoRows = ({ rows }: { rows: [string, ReactNode][] }) => (
  <div className="card tight">
    {rows.map(([k, v]) => (
      <div key={k} className="info-row">
        <span>{k}</span>
        <span>{v}</span>
      </div>
    ))}
  </div>
);

export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export const Empty = ({ text, action }: { text: string; action?: ReactNode }) => (
  <div className="empty">
    <p>{text}</p>
    {action}
  </div>
);

/** 회색 트랙의 세그먼트 탭 */
export function Seg<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o} role="tab" aria-selected={o === value} className={o === value ? 'on' : ''} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/** 알약 모양 단일 선택 (역 선택 등) */
export function Pills<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <div className="pills" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} role="radio" aria-checked={o === value} className={`pill ${o === value ? 'on' : ''}`} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/** 드롭다운 상자 (시안: 흰 상자 + 아래 화살표) */
export function SelectBox<T extends string>({ options, value, onChange, label, placeholder }: { options: readonly T[]; value: T | null; onChange: (v: T) => void; label: string; placeholder: string }) {
  return (
    <label className="box">
      <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value as T)}>
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <Icon name="down" size={22} />
    </label>
  );
}

export interface TimelineItem {
  t: ReactNode;
  small?: string;
  s?: string;
  state?: 'done' | 'now' | 'fail' | 'skip';
}
export const Timeline = ({ items }: { items: TimelineItem[] }) => (
  <ol className="timeline">
    {items.map((it, i) => (
      <li key={i} className={it.state ?? ''}>
        <div className="t">
          {it.t} {it.small && <small>{it.small}</small>}
        </div>
        {it.s && <div className="s">{it.s}</div>}
      </li>
    ))}
  </ol>
);

/** 원 + 연결선 진행 단계. now = 현재 단계 번호(0부터), 그 앞은 완료 */
export function ProgressSteps({ steps, now }: { steps: string[]; now: number }) {
  const pct = steps.length > 1 ? (Math.min(now, steps.length - 1) / (steps.length - 1)) * 100 : 0;
  return (
    <div className="card" style={{ padding: 0 }}>
      <div className="progress-steps">
        <div className="track"><i style={{ width: `${pct}%` }} /></div>
        {steps.map((st, i) => (
          <div key={st} className={`step ${i < now ? 'done' : i === now ? 'now' : ''}`}>
            <span className="ball">{i < now && <Icon name="check" size={16} stroke={3} />}</span>
            {st}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 탑승 코드 4칸 — 보기 전용 */
export const CodeBoxes = ({ code }: { code: string }) => (
  <div className="code-boxes" aria-label={`탑승 코드 ${code}`}>
    {code.split('').map((d, i) => (
      <span key={i}>{d}</span>
    ))}
  </div>
);

/** 탑승 코드 4칸 — 입력 (숨은 입력칸 하나로 받는다) */
export function CodeInput({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="code-boxes" onClick={() => ref.current?.focus()}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={i === Math.min(value.length, 3) ? 'cur' : ''}>{value[i] ?? ''}</span>
      ))}
      <input
        ref={ref}
        aria-label="탑승 코드"
        inputMode="numeric"
        maxLength={4}
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, '').slice(0, 4);
          onChange(v);
          if (v.length === 4) onDone(v);
        }}
      />
    </div>
  );
}

/** 가운데 원형 아이콘 + 제목 + 설명 (시안 18쪽 예외 화면) */
export const Result = ({ icon, tone, title, desc, children }: { icon: string; tone: 'gray' | 'red' | 'blue'; title: ReactNode; desc?: ReactNode; children?: ReactNode }) => (
  <div className="result">
    <span className={`ic ${tone}`}><Icon name={icon} size={38} stroke={2.4} /></span>
    <h2>{title}</h2>
    {desc && <p>{desc}</p>}
    {children}
  </div>
);

export const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
);

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** HH:MM을 다음 10분 단위로 올린다 (23:50 상한) */
export const snapTime = (v: string) => {
  const [a, b] = v.split(':').map(Number);
  const t = Math.min(a * 60 + Math.ceil(b / 10) * 10, 23 * 60 + 50);
  return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
};

/**
 * 날짜·시각 상자 (시안 모양) + 누르면 폰 안에서 올라오는 선택 시트.
 * date: 오늘부터 7일 카드 · time: 시(0~23) · 분(10분 단위) 칩. min(HH:MM) 이전 시각은 막는다.
 */
export function PickerBox({ type, value, onChange, display, icon, label, min }: { type: 'date' | 'time'; value: string; onChange: (v: string) => void; display: ReactNode; icon?: string; label: string; min?: string }) {
  const { s } = usePhone();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const show = () => { setDraft(type === 'time' ? snapTime(value) : value); setOpen(true); };
  const [h, m] = (draft || '00:00').split(':').map(Number);
  const minMin = min ? Number(min.slice(0, 2)) * 60 + Number(min.slice(3)) : -1;
  const tooEarly = (hh: number, mm: number) => hh * 60 + mm < minMin;
  // 오늘 남은 시각이 없으면(min이 23:50 뒤) 날짜 카드에서 오늘을 뺀다
  const skip = type === 'date' && minMin > 23 * 60 + 50 ? 1 : 0;
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(s.now); d.setDate(d.getDate() + skip + i); return d; });
  return (
    <>
      <button type="button" className="box picker" aria-label={label} aria-haspopup="dialog" onClick={show}>
        <span style={{ flex: 1, textAlign: 'left' }}>{display}</span>
        {icon && <Icon name={icon} size={22} />}
      </button>
      {open && (
        <Sheet title={type === 'date' ? '날짜 선택' : '시각 선택'} onClose={() => setOpen(false)}>
          {type === 'date' ? (
            <div className="day-grid" role="radiogroup" aria-label="날짜">
              {days.map((d, k) => {
                const i = k + skip;
                const v = isoDay(d);
                return (
                  <button key={v} role="radio" aria-checked={draft === v} className={draft === v ? 'on' : ''} onClick={() => setDraft(v)}>
                    <small>{i === 0 ? '오늘' : i === 1 ? '내일' : DOW[d.getDay()]}</small>
                    <b>{d.getDate()}</b>
                    <small>{d.getMonth() + 1}월</small>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <p className="label" style={{ marginTop: 0 }}>시</p>
              <div className="chip-grid six" role="radiogroup" aria-label="시">
                {Array.from({ length: 24 }, (_, hh) => (
                  <button key={hh} role="radio" aria-checked={hh === h} disabled={tooEarly(hh, 50)} className={hh === h ? 'on' : ''}
                    onClick={() => setDraft(`${pad2(hh)}:${pad2(tooEarly(hh, m) ? Math.ceil((minMin % 60) / 10) * 10 % 60 : m)}`)}>
                    {hh}시
                  </button>
                ))}
              </div>
              <p className="label">분</p>
              <div className="chip-grid six" role="radiogroup" aria-label="분">
                {[0, 10, 20, 30, 40, 50].map((mm) => (
                  <button key={mm} role="radio" aria-checked={mm === m} disabled={tooEarly(h, mm)} className={mm === m ? 'on' : ''} onClick={() => setDraft(`${pad2(h)}:${pad2(mm)}`)}>
                    {pad2(mm)}분
                  </button>
                ))}
              </div>
            </>
          )}
          <Button disabled={type === 'time' && tooEarly(h, m)} onClick={() => { onChange(draft); setOpen(false); }}>
            {type === 'date' ? '선택' : `${draft} 선택`}
          </Button>
        </Sheet>
      )}
    </>
  );
}

export const Avatar = ({ name }: { name: string }) => <span className="avatar">{name.slice(0, 1)}</span>;

export const Person = ({ name, sub, extra }: { name: string; sub: ReactNode; extra?: ReactNode }) => (
  <div className="person">
    <Avatar name={name} />
    <div style={{ flex: 1 }}>
      <p><span className="name">{name}</span> {extra}</p>
      <p className="small muted">{sub}</p>
    </div>
  </div>
);

export const MapBox = () => (
  <div className="map" aria-hidden="true">
    <Icon name="pin" size={40} stroke={2.4} />
  </div>
);
