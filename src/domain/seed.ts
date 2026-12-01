import { DAY, HOUR, MIN } from './config';
import { stopsFor } from './routes';
import type { Ride, State, Station, User } from './types';

export const RIDER = 'u-rider';
export const DRIVER = 'u-driver';
export const PROF = 'u-prof';

const user = (id: string, nickname: string, email: string, kind: User['kind'], up: number): User => ({
  id, nickname, email, kind, noShowCount: 0, up, down: 0,
});

/** 10분 단위로 올림 — 시연 화면의 출발 시각을 보기 좋게 */
const roundUp = (t: number) => Math.ceil(t / (10 * MIN)) * 10 * MIN;

const ride = (id: string, driverId: string, departAt: number, terminal: Station, seatsOpen: number): Ride => ({
  id, driverId, departAt, terminal, stops: stopsFor(terminal), seatsOpen, status: 'open', stopsDone: [],
});

export function seed(now: number): State {
  const t = roundUp(now);
  const s: State = {
    v: 1,
    now,
    clockOffset: 0,
    seq: 100,
    rng: 20261201,
    users: {
      [RIDER]: user(RIDER, '삼육새내기', 'freshman@syuin.ac.kr', 'student', 12),
      [DRIVER]: user(DRIVER, '카풀러1', 'carpooler1@syuin.ac.kr', 'student', 20),
      'u-c': user('u-c', '카풀러2', 'carpooler2@syuin.ac.kr', 'student', 8),
      'u-d': user('u-d', '카풀러3', 'carpooler3@syuin.ac.kr', 'student', 5),
      'u-x': user('u-x', '동승자X', 'rider-x@syuin.ac.kr', 'student', 3),
      [PROF]: user(PROF, '김교수', 'prof.kim@syuin.ac.kr', 'staff', 15),
    },
    vehicles: {
      [DRIVER]: { driverId: DRIVER, plate: '12가 3456', model: '아반떼', color: '흰색', seats: 3 },
      'u-c': { driverId: 'u-c', plate: '34나 5678', model: '쏘나타', color: '검정', seats: 3 },
      'u-d': { driverId: 'u-d', plate: '56다 7890', model: '카니발', color: '회색', seats: 5 },
      [PROF]: { driverId: PROF, plate: '78라 1234', model: '그랜저', color: '남색', seats: 3 },
    },
    subscriptions: {
      'u-x': { userId: 'u-x', startAt: now - 5 * DAY, endAt: now + 25 * DAY, autoRenew: true },
    },
    subPayments: [],
    rides: {
      'r-full': ride('r-full', 'u-c', t + 20 * MIN, '석계', 1),
      'r-gong': ride('r-gong', 'u-c', t + 1 * HOUR, '공릉', 3),
      'r-tmr': ride('r-tmr', 'u-d', t + DAY, '별내', 4),
    },
    bookings: {
      // r-full을 마감시키는 기존 예약
      'b-x': { id: 'b-x', rideId: 'r-full', riderId: 'u-x', pickup: '도서관 앞', dropoff: '석계', code: '4821', status: 'confirmed', createdAt: now - HOUR },
    },
    completedRides: { [DRIVER]: 9, 'u-c': 4, 'u-d': 2, [PROF]: 0 },
    points: [
      { id: 'p-seed', driverId: DRIVER, kind: 'earn', amount: 500, key: 'seed', at: now - 7 * DAY, memo: '이전 적립(시연 데이터)' },
    ],
    redemptions: [],
    notifications: [],
  };
  return s;
}
