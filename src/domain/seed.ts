import { DAY, HOUR, MIN, PICKUPS, REWARD } from './config';
import { stopsFor } from './routes';
import type { Ride, State, Station, User } from './types';

export const RIDER = 'u-rider';
export const DRIVER = 'u-driver';
export const PROF = 'u-prof';
/** 기프티콘 교환 시연용 운전자: 완료 운행 20회 → 10,000P 보유 */
export const VETERAN = 'u-old';

const user = (id: string, nickname: string, email: string, kind: User['kind'], up: number): User => ({
  id, nickname, email, kind, noShowCount: 0, up, down: 0,
});

/** 10분 단위로 올림 — 시연 화면의 출발 시각을 보기 좋게 */
const roundUp = (t: number) => Math.ceil(t / (10 * MIN)) * 10 * MIN;

const ride = (id: string, driverId: string, departAt: number, terminal: Station, seatsOpen: number, meetAt: string): Ride => ({
  id, driverId, departAt, terminal, stops: stopsFor(terminal), seatsOpen, meetAt, status: 'open',
});

/** 저장된 예전 데이터를 현재 규칙에 맞춘다: 정차역은 항상 현재 노선 규칙으로, 없는 만남 장소는 기본값으로.
 *  다시 방문했을 때 앞으로 출발할 운행이 없으면 지금 기준으로 검색용 운행을 새로 채운다 (기존 기록은 유지) */
export function upgrade(s: State, now = s.now): State {
  const rides = Object.fromEntries(
    Object.entries(s.rides).map(([id, r]) => [id, { ...r, stops: stopsFor(r.terminal), meetAt: r.meetAt || PICKUPS[0] }]),
  );
  const t = roundUp(now);
  const fresh = Object.values(rides).some((r) => r.status === 'open' && r.departAt > now) ? {} : fillRides(now, t, `r-f${t}-`);
  return { ...s, now: Math.max(s.now, now), rides: { ...rides, ...fresh }, registrations: s.registrations ?? {} };
}

const FILL_DRIVERS = ['u-c', 'u-d', 'u-e', 'u-f', 'u-g', 'u-h', 'u-i', PROF];
const FILL_LINES: Station[] = ['석계', '공릉', '먹골', '태릉입구', '화랑대', '별내'];

/** 검색 화면이 비지 않도록 채우는 운행: 오늘은 지금부터 6시간 동안 15분 간격, 내일은 등교·퇴근 시간대 */
function fillRides(now: number, t: number, prefix = 'r-f'): Record<string, Ride> {
  const out: Record<string, Ride> = {};
  const add = (k: number, departAt: number) => {
    const id = `${prefix}${k}`;
    const driver = FILL_DRIVERS[k % FILL_DRIVERS.length];
    out[id] = ride(id, driver, departAt, FILL_LINES[k % FILL_LINES.length], [3, 2, 3, 1][k % 4], PICKUPS[k % PICKUPS.length]);
  };
  for (let k = 0; k < 24; k++) add(k, t + 15 * MIN * (k + 1));
  const tomorrow = (h: number, m: number) => new Date(now + DAY).setHours(h, m, 0, 0);
  const times: [number, number][] = [[8, 0], [8, 15], [8, 30], [8, 45], [9, 0], [9, 30], [18, 0], [18, 20], [18, 40], [19, 0]];
  times.forEach(([h, m], i) => add(24 + i, tomorrow(h, m)));
  return out;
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
      'u-h': user('u-h', '햇살', 'sunshine@syuin.ac.kr', 'student', 9),
      'u-i': user('u-i', '초록불', 'greenlight@syuin.ac.kr', 'student', 6),
      [VETERAN]: user(VETERAN, '기존 유저', 'veteran@syuin.ac.kr', 'student', 31),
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
      'u-h': { driverId: 'u-h', plate: '33아 9753', model: '레이', color: '노란색', seats: 3 },
      'u-i': { driverId: 'u-i', plate: '44자 3579', model: '셀토스', color: '초록색', seats: 3 },
      [VETERAN]: { driverId: VETERAN, plate: '55차 2020', model: '스포티지', color: '흰색', seats: 3 },
      [PROF]: { driverId: PROF, plate: '78라 1234', model: '그랜저', color: '남색', seats: 3 },
    },
    registrations: {},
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
      ...fillRides(now, t),
    },
    bookings: {
      // r-full을 마감시키는 기존 예약
      'b-x': { id: 'b-x', rideId: 'r-full', riderId: 'u-x', pickup: '도서관 앞', dropoff: '석계', code: '4821', status: 'confirmed', createdAt: now - HOUR },
    },
    completedRides: { [DRIVER]: 9, 'u-c': 4, 'u-d': 2, 'u-e': 6, 'u-f': 3, 'u-g': 7, 'u-h': 5, 'u-i': 2, [VETERAN]: 20, [PROF]: 0 },
    // 기존 유저: 10회 · 20회 달성 때 받은 포인트 (규칙과 같은 원장 key)
    points: [
      { id: 'p-old1', driverId: VETERAN, kind: 'earn', amount: REWARD, key: `milestone:${VETERAN}:1`, at: now - 20 * DAY, memo: '완료 운행 10회 달성' },
      { id: 'p-old2', driverId: VETERAN, kind: 'earn', amount: REWARD, key: `milestone:${VETERAN}:2`, at: now - 2 * DAY, memo: '완료 운행 20회 달성' },
    ],
    redemptions: [],
    notifications: [],
  };
  return s;
}
