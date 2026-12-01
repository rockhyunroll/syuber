import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Tone } from './format';
import type { Station } from './domain/types';
import { usePhone } from './phone';

const PATHS: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  ticket: 'M4 7h16v4a2 2 0 000 4v4H4v-4a2 2 0 000-4zM10 7v12',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  plus: 'M12 5v14M5 12h14',
  inbox: 'M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5',
  point: 'M12 3a9 9 0 100 18 9 9 0 000-18zM10 16V8h3a2.5 2.5 0 010 5h-3',
  car: 'M5 16V11l2-5h10l2 5v5M5 16h14M5 16v2M19 16v2M7.5 13.5h.01M16.5 13.5h.01',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0',
  check: 'M5 12l5 5 9-10',
  close: 'M6 6l12 12M18 6L6 18',
};

export const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

/** 뒤로가기 + 제목 */
export function Header({ title, right }: { title: string; right?: ReactNode }) {
  const { back, session } = usePhone();
  return (
    <header className="hdr">
      {session.stack.length > 1 && (
        <button className="icon-btn" onClick={back} aria-label="뒤로">
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      <div className="hdr-right">{right}</div>
    </header>
  );
}

export const Card = ({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) =>
  onClick ? (
    <button className={`card tap ${className}`} onClick={onClick}>
      {children}
    </button>
  ) : (
    <div className={`card ${className}`}>{children}</div>
  );

export const Chip = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`chip ${tone}`}>{children}</span>;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'danger' | 'ghost' };
export const Button = ({ kind = 'primary', className = '', ...rest }: BtnProps) => <button className={`btn ${kind} ${className}`} {...rest} />;

/** 화면 하단 고정 버튼 영역 */
export const Footer = ({ children }: { children: ReactNode }) => <div className="footer">{children}</div>;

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

export function Choice<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} role="radio" aria-checked={o === value} className={o === value ? 'on' : ''} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export const Row = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="row">
    <span className="muted">{k}</span>
    <span>{v}</span>
  </div>
);

/** 학교 → 정차역 세로 경로. skipped는 흐리게, done은 체크 */
export function RouteLine({ stops, terminal, start, skipped = [], done = [] }: { stops: Station[]; terminal: Station; start?: string; skipped?: Station[]; done?: Station[] }) {
  return (
    <ol className="route">
      <li className="first">
        <b>학교</b> <span className="muted">{start}</span>
      </li>
      {stops.map((st) => (
        <li key={st} className={`${st === terminal ? 'last' : ''} ${skipped.includes(st) ? 'skip' : ''} ${done.includes(st) ? 'done' : ''}`}>
          <b>{st}</b>{' '}
          <span className="muted">{skipped.includes(st) ? '정차 안 함' : st === terminal ? '종착역' : '자동 경유'}</span>
        </li>
      ))}
    </ol>
  );
}

export const Avatar = ({ name }: { name: string }) => <span className="avatar">{name.slice(0, 1)}</span>;
