import { DAY, HOUR, MIN, PICKUPS } from './config';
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

const ride = (id: string, driverId: string, departAt: number, terminal: Station, seatsOpen: number, meetAt: string): Ride => ({
  id, driverId, departAt, terminal, stops: stopsFor(terminal), seatsOpen, meetAt, status: 'open',
});

/** 저장된 예전 데이터를 현재 규칙에 맞춘다: 정차역은 항상 현재 노선 규칙으로, 없는 만남 장소는 기본값으로 */
export function upgrade(s: State): State {
  const rides = Object.fromEntries(
    Object.entries(s.rides).map(([id, r]) => [id, { ...r, stops: stopsFor(r.terminal), meetAt: r.meetAt || PICKUPS[0] }]),
  );
  return { ...s, rides };
}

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
      'u-e': user('u-e', '달빛', 'moonlight@syuin.ac.kr', 'student', 8),
      'u-f': user('u-f', '맑은하늘', 'clearsky@syuin.ac.kr', 'student', 5),
      'u-g': user('u-g', '새벽별', 'dawnstar@syuin.ac.kr', 'student', 11),
      'u-x': user('u-x', '동승자X', 'rider-x@syuin.ac.kr', 'student', 3),
      [PROF]: user(PROF, '김교수', 'prof.kim@syuin.ac.kr', 'staff', 15),
    },
    vehicles: {
      [DRIVER]: { driverId: DRIVER, plate: '12가 3456', model: '아반떼', color: '흰색', seats: 3 },
      'u-c': { driverId: 'u-c', plate: '34나 5678', model: '쏘나타', color: '검정', seats: 3 },
      'u-d': { driverId: 'u-d', plate: '56다 7890', model: '카니발', color: '회색', seats: 5 },
      'u-e': { driverId: 'u-e', plate: '90마 2468', model: '모닝', color: '하늘색', seats: 3 },
      'u-f': { driverId: 'u-f', plate: '11바 1357', model: '투싼', color: '흰색', seats: 3 },
      'u-g': { driverId: 'u-g', plate: '22사 8642', model: 'K5', color: '은색', seats: 3 },
      [PROF]: { driverId: PROF, plate: '78라 1234', model: '그랜저', color: '남색', seats: 3 },
    },
    subscriptions: {
      'u-x': { userId: 'u-x', startAt: now - 5 * DAY, endAt: now + 25 * DAY, autoRenew: true },
    },
    subPayments: [],
    rides: {
      // 검색 결과를 채우는 다른 운전자들의 운행 (만남 장소는 운전자가 정함)
      'r-full': ride('r-full', 'u-c', t + 20 * MIN, '석계', 1, '도서관 앞'),
      'r-mok': ride('r-mok', 'u-e', t + 40 * MIN, '먹골', 3, '바울관 옆'),
      'r-gong': ride('r-gong', 'u-c', t + 1 * HOUR, '공릉', 3, '정문 버스정류장'),
      'r-tae': ride('r-tae', 'u-f', t + 80 * MIN, '태릉입구', 2, '도서관 앞'),
      'r-seok': ride('r-seok', 'u-g', t + 100 * MIN, '석계', 3, '바울관 옆'),
      'r-hwa': ride('r-hwa', 'u-d', t + 130 * MIN, '화랑대', 4, '정문 버스정류장'),
      'r-byeol': ride('r-byeol', 'u-e', t + 160 * MIN, '별내', 3, '도서관 앞'),
      'r-tmr': ride('r-tmr', 'u-d', t + DAY, '별내', 4, '정문 버스정류장'),
      'r-tmr2': ride('r-tmr2', 'u-f', t + DAY + 30 * MIN, '석계', 3, '도서관 앞'),
    },
    bookings: {
      // r-full을 마감시키는 기존 예약
      'b-x': { id: 'b-x', rideId: 'r-full', riderId: 'u-x', pickup: '도서관 앞', dropoff: '석계', code: '4821', status: 'confirmed', createdAt: now - HOUR },
    },
    completedRides: { [DRIVER]: 9, 'u-c': 4, 'u-d': 2, 'u-e': 6, 'u-f': 3, 'u-g': 7, [PROF]: 0 },
    points: [],
    redemptions: [],
    notifications: [],
  };
  return s;
}
