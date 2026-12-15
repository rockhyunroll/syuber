import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react';
import { reduce, type Action } from './domain/reduce';
import { seed, upgrade } from './domain/seed';
import type { State } from './domain/types';

const KEY = 'syuber:v1';

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as State) : null;
    if (s?.v === 1) return upgrade(s, Date.now() + (s.clockOffset ?? 0));
  } catch {
    // 저장소 차단·손상 시 시드로 시작 (AT-U4)
  }
  return seed(Date.now());
}

function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 저장 불가 환경: 메모리 상태로만 동작
  }
}

/** reducer가 액션을 처리할 때 쓰는 시각. UI 사전 검사도 같은 시각으로 해야 결과가 어긋나지 않는다 */
export const liveNow = (s: State) => Math.max(s.now, Date.now() + s.clockOffset);
const withClock = (s: State, a: Action) => reduce({ ...s, now: liveNow(s) }, a);

const Ctx = createContext<{ s: State; dispatch: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, dispatch] = useReducer(withClock, undefined, load);
  useEffect(() => save(s), [s]);
  useEffect(() => {
    const t = setInterval(() => dispatch({ type: 'tick', ms: 0 }), 15_000); // 시계 갱신 + 시간 경과 처리
    return () => clearInterval(t);
  }, []);
  return <Ctx.Provider value={{ s, dispatch }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx)!;
