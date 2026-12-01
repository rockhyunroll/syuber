import { createContext, useContext, type ReactNode } from 'react';
import type { Action } from './domain/reduce';
import type { State, Target, User } from './domain/types';

export type Mode = 'rider' | 'driver';
export interface Screen {
  id: string;
  p?: Record<string, string>;
}
export interface Session {
  userId: string | null;
  mode: Mode;
  stack: Screen[];
}

export const HOME: Record<Mode, string> = { rider: 'C4', driver: 'C5' };
export const TABS: Record<Mode, { id: string; label: string; icon: string }[]> = {
  rider: [
    { id: 'C4', label: '홈', icon: 'home' },
    { id: 'P2', label: '카풀 찾기', icon: 'search' },
    { id: 'P7', label: '내 예약', icon: 'calendar' },
    { id: 'P8', label: '이용 내역', icon: 'receipt' },
    { id: 'C6', label: 'MY', icon: 'user' },
  ],
  driver: [
    { id: 'C5', label: '홈', icon: 'home' },
    { id: 'D2', label: '운행 등록', icon: 'plus' },
    { id: 'D5', label: '신청 관리', icon: 'inbox' },
    { id: 'D8', label: '포인트', icon: 'point' },
    { id: 'C6', label: 'MY', icon: 'user' },
  ],
};

/** 시안에서 탭바를 함께 보여 주는 하위 화면 → 강조할 탭 */
export const TAB_OF: Record<string, string> = { C7: 'C6', D4: 'D2' };

export const loggedOut = (): Session => ({ userId: null, mode: 'rider', stack: [{ id: 'C1' }] });
export const loggedIn = (userId: string, mode: Mode): Session => ({ userId, mode, stack: [{ id: HOME[mode] }] });

export const targetScreen = (t: Target): Screen => {
  const { screen, ...p } = t;
  return { id: screen, p: p as Record<string, string> };
};
export const targetMode = (t: Target): Mode => (t.screen.startsWith('D') ? 'driver' : 'rider');

export interface PhoneApi {
  s: State;
  me: User | null;
  session: Session;
  screen: Screen;
  push: (id: string, p?: Record<string, string>) => void;
  replace: (id: string, p?: Record<string, string>) => void;
  back: () => void;
  tab: (id: string) => void;
  setMode: (m: Mode) => void;
  login: (userId: string, mode: Mode) => void;
  logout: () => void;
  act: (a: Action) => void;
}

const Ctx = createContext<PhoneApi | null>(null);
export const PhoneProvider = ({ api, children }: { api: PhoneApi; children: ReactNode }) => <Ctx.Provider value={api}>{children}</Ctx.Provider>;
export const usePhone = () => useContext(Ctx)!;
