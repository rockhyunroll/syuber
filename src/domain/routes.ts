import type { Booking, Ride, State, Station } from './types';

// 학교에서 별내를 뺀 모든 노선은 화랑대 → 태릉입구를 지난 뒤 갈라진다
// (태릉입구에서 좌회전 먹골 · 우회전 공릉 · 직진 석계). 별내는 반대 방향 단독 노선
const ROUTES: Record<Station, Station[]> = {
  화랑대: ['화랑대'],
  태릉입구: ['화랑대', '태릉입구'],
  석계: ['화랑대', '태릉입구', '석계'],
  공릉: ['화랑대', '태릉입구', '공릉'],
  먹골: ['화랑대', '태릉입구', '먹골'],
  별내: ['별내'],
};

export const stopsFor = (terminal: Station): Station[] => [...ROUTES[terminal]];

export const bookingsOf = (s: State, rideId: string): Booking[] =>
  Object.values(s.bookings).filter((b) => b.rideId === rideId);

const SEAT_TAKING = ['confirmed', 'boarded'];
export const seatsLeft = (s: State, ride: Ride): number =>
  ride.seatsOpen - bookingsOf(s, ride.id).filter((b) => SEAT_TAKING.includes(b.status)).length;

/** 운행 중 실제로 서는 역: 탑승자가 내리는 역 + 종착역 (하차자 없는 중간역은 생략) */
const ON_BOARD = ['boarded', 'arrival_confirmed', 'disputed', 'resolved'];
export const activeStops = (s: State, ride: Ride): Station[] => {
  // 출발 전에는 확정 예약 기준 미리보기, 출발 후에는 실제 탑승자 기준
  const counted = ride.status === 'open' ? SEAT_TAKING : ON_BOARD;
  const drops = new Set(
    bookingsOf(s, ride.id)
      .filter((b) => counted.includes(b.status))
      .map((b) => b.dropoff),
  );
  return ride.stops.filter((st) => st === ride.terminal || drops.has(st));
};

export interface SearchQuery {
  date: number; // 그 날짜 안의 아무 시각
  from: number; // 이 시각 이후 출발
  dropoff?: Station; // 없으면 전체
  viewerId: string;
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export const searchRides = (s: State, q: SearchQuery): Ride[] =>
  Object.values(s.rides)
    .filter(
      (r) =>
        r.status === 'open' &&
        r.driverId !== q.viewerId &&
        sameDay(r.departAt, q.date) &&
        r.departAt >= q.from &&
        r.departAt > s.now &&
        (!q.dropoff || r.stops.includes(q.dropoff)),
    )
    .sort((a, b) => a.departAt - b.departAt);
