import { seatsLeft } from './domain/routes';
import type { Booking, Ride, State } from './domain/types';

const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** HH:MM을 다음 10분 단위로 올린다 (23:50 상한) */
export const snapTime = (v: string) => {
  const [a, b] = v.split(':').map(Number);
  const t = Math.min(a * 60 + Math.ceil(b / 10) * 10, 23 * 60 + 50);
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
};
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const mdw = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
};
export const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
};
export const dayLabel = (t: number, now: number) => {
  const a = new Date(t).toDateString();
  if (a === new Date(now).toDateString()) return '오늘';
  if (a === new Date(now + 86_400_000).toDateString()) return '내일';
  return mdw(t);
};
export const when = (t: number, now: number) => `${dayLabel(t, now)} ${hhmm(t)}`;
export const pts = (n: number) => `${n.toLocaleString()}P`;
export const won = (n: number) => `${n.toLocaleString()}원`;

export type Tone = 'blue' | 'yellow' | 'red' | 'green' | 'gray';

export function rideBadge(s: State, r: Ride): [string, Tone] {
  switch (r.status) {
    case 'open':
      if (r.departAt <= s.now) return ['출발 시각 지남', 'gray'];
      if (seatsLeft(s, r) <= 0) return ['마감', 'gray'];
      return r.departAt - s.now <= 30 * 60_000 ? ['출발 임박', 'red'] : ['모집 중', 'yellow'];
    case 'in_progress':
      return ['운행 중', 'blue'];
    case 'arrived':
      return ['도착 · 확인 대기', 'blue'];
    case 'completed':
      return ['운행 완료', 'green'];
    case 'held':
      return ['실적 보류', 'red'];
    case 'void':
      return ['실적 불인정', 'gray'];
    case 'canceled':
      return ['운행 취소', 'gray'];
  }
}

export function bookingBadge(s: State, b: Booking): [string, Tone] {
  switch (b.status) {
    case 'requested':
      return ['수락 대기', 'yellow'];
    case 'confirmed':
      return ['예약 확정', 'blue'];
    case 'boarded':
      return s.rides[b.rideId].status === 'arrived' ? ['도착 확인 필요', 'red'] : ['탑승 중', 'blue'];
    case 'arrival_confirmed':
      return ['이용 완료', 'green'];
    case 'disputed':
      return ['이의 검토 중', 'red'];
    case 'resolved':
      return ['검토 완료', 'gray'];
    case 'rejected':
    case 'withdrawn':
    case 'expired':
      return ['신청 종료', 'gray'];
    case 'canceled':
      return ['예약 취소', 'gray'];
    case 'canceled_by_driver':
      return ['운행 취소됨', 'gray'];
    case 'no_show':
      return ['노쇼', 'red'];
  }
}

/** 진행 중으로 볼 예약 (내 예약 '진행 중' 탭) */
export const isActiveBooking = (b: Booking) => ['requested', 'confirmed', 'boarded', 'disputed'].includes(b.status);
