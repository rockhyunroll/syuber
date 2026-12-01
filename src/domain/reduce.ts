import { AUTO_CONFIRM_MS, ITEMS, N, PICKUPS, REWARD, SUB_DAYS, SUB_PRICE, DAY, REG_SAMPLE, REJECT_REASON } from './config';
import { bookingsOf, seatsLeft, stopsFor } from './routes';
import { seed } from './seed';
import type { Booking, BookingStatus, DisputeReason, PointEntry, Ride, State, Station, Target } from './types';

export type Action =
  | { type: 'reset'; now: number }
  | { type: 'tick'; ms: number }
  | { type: 'signUp'; email: string; nickname: string }
  | { type: 'requestRegistration'; userId: string }
  | { type: 'reviewRegistration'; userId: string; approve: boolean }
  | { type: 'subscribe'; userId: string }
  | { type: 'toggleAutoRenew'; userId: string }
  | { type: 'postRide'; driverId: string; departAt: number; terminal: Station; seatsOpen: number; meetAt?: string }
  | { type: 'cancelRide'; rideId: string }
  | { type: 'requestBooking'; riderId: string; rideId: string; dropoff: Station }
  | { type: 'withdrawBooking'; bookingId: string }
  | { type: 'acceptBooking'; bookingId: string }
  | { type: 'rejectBooking'; bookingId: string }
  | { type: 'cancelBooking'; bookingId: string }
  | { type: 'verifyCode'; rideId: string; code: string }
  | { type: 'startRide'; rideId: string }
  | { type: 'reportNoShow'; bookingId: string }
  | { type: 'arriveRide'; rideId: string }
  | { type: 'confirmArrival'; bookingId: string }
  | { type: 'dispute'; bookingId: string; reason: DisputeReason }
  | { type: 'resolveDispute'; rideId: string; accept: boolean }
  | { type: 'rate'; bookingId: string; by: 'rider' | 'driver'; positive: boolean | null }
  | { type: 'redeem'; driverId: string; itemId: string; requestId: string }
  | { type: 'readNotifications'; userId: string };

// ---------- 조회 (UI와 사전 조건이 같이 쓴다) ----------

export const SCHOOL_DOMAIN = '@syuin.ac.kr';
export const isSchoolEmail = (email: string) => /^[^\s@]+@syuin\.ac\.kr$/i.test(email.trim());
export const findUserByEmail = (s: State, email: string) =>
  Object.values(s.users).find((u) => u.email === email.trim().toLowerCase());
export const nicknameTaken = (s: State, nickname: string) =>
  Object.values(s.users).some((u) => u.nickname === nickname.trim());

export const isSubscribed = (s: State, userId: string): boolean => {
  const sub = s.subscriptions[userId];
  return !!sub && s.now < sub.endAt;
};

export const balance = (s: State, driverId: string): number =>
  s.points.filter((p) => p.driverId === driverId).reduce((sum, p) => sum + (p.kind === 'earn' ? p.amount : -p.amount), 0);

const LIVE: BookingStatus[] = ['requested', 'confirmed', 'boarded'];

export type RequestError = 'not_subscribed' | 'closed' | 'full' | 'duplicate' | 'own_ride' | 'bad_dropoff' | 'staff';
export function canRequest(s: State, riderId: string, rideId: string, dropoff?: Station): RequestError | null {
  const ride = s.rides[rideId];
  if (s.users[riderId]?.kind === 'staff') return 'staff';
  if (!ride || ride.status !== 'open' || ride.departAt <= s.now) return 'closed';
  if (ride.driverId === riderId) return 'own_ride';
  if (bookingsOf(s, rideId).some((b) => b.riderId === riderId && LIVE.includes(b.status))) return 'duplicate';
  if (seatsLeft(s, ride) <= 0) return 'full';
  if (dropoff && !ride.stops.includes(dropoff)) return 'bad_dropoff';
  if (!isSubscribed(s, riderId)) return 'not_subscribed';
  return null;
}

export type CodeCheck = 'ok' | 'mismatch' | 'already';
export function checkCode(s: State, rideId: string, code: string): CodeCheck {
  const b = bookingsOf(s, rideId).find((x) => x.code === code);
  if (!b || !['confirmed', 'boarded'].includes(b.status)) return 'mismatch';
  return b.status === 'boarded' ? 'already' : 'ok';
}

export const canPostAt = (s: State, departAt: number) => departAt > s.now;

// ---------- 내부 도우미 (불변 갱신) ----------

const nextId = (s: State, p: string): [State, string] => [{ ...s, seq: s.seq + 1 }, `${p}${s.seq}`];

const nextRand = (s: State): [State, number] => {
  const rng = (s.rng * 1103515245 + 12345) % 2147483648;
  return [{ ...s, rng }, rng];
};

const setRide = (s: State, id: string, patch: Partial<Ride>): State => ({
  ...s,
  rides: { ...s.rides, [id]: { ...s.rides[id], ...patch } },
});

const setBooking = (s: State, id: string, patch: Partial<Booking>): State => ({
  ...s,
  bookings: { ...s.bookings, [id]: { ...s.bookings[id], ...patch } },
});

const notify = (s: State, userId: string, text: string, target: Target): State => {
  const [s2, id] = nextId(s, 'n');
  return { ...s2, notifications: [...s2.notifications, { id, userId, text, target, at: s.now, read: false }] };
};

function addPoint(s: State, e: Omit<PointEntry, 'id' | 'at'>): State {
  if (s.points.some((p) => p.key === e.key)) return s; // 멱등 ③: 같은 key는 한 번만
  if (e.kind === 'spend' && balance(s, e.driverId) < e.amount) return s;
  const [s2, id] = nextId(s, 'p');
  return { ...s2, points: [...s2.points, { ...e, id, at: s.now }] };
}

function markNoShow(s: State, bookingId: string): State {
  const b = s.bookings[bookingId];
  const u = s.users[b.riderId];
  s = setBooking(s, b.id, { status: 'no_show' });
  s = { ...s, users: { ...s.users, [u.id]: { ...u, noShowCount: u.noShowCount + 1 } } };
  return notify(s, b.riderId, '탑승하지 않아 노쇼로 기록되었어요', { screen: 'X3', bookingId: b.id });
}

/** 운행 1회를 실적에 반영. 10의 배수면 포인트 지급 */
function countRide(s: State, rideId: string): State {
  const ride = s.rides[rideId];
  if (ride.countedAt) return s; // 멱등 ②
  const d = ride.driverId;
  const n = (s.completedRides[d] ?? 0) + 1;
  s = setRide(s, rideId, { status: 'completed', countedAt: s.now });
  s = { ...s, completedRides: { ...s.completedRides, [d]: n } };
  s = notify(s, d, `운행 완료! 실적 ${n}회가 되었어요`, { screen: 'D8' });
  if (n % N === 0) {
    s = addPoint(s, { driverId: d, kind: 'earn', amount: REWARD, key: `milestone:${d}:${n / N}`, memo: `완료 운행 ${n}회 달성` });
    s = notify(s, d, `+${REWARD.toLocaleString()}P 지급 (완료 운행 ${n}회 달성)`, { screen: 'D8' });
  }
  return s;
}

/** 탑승자 전원이 확인했는지 보고 운행 완료·보류를 결정 */
function settleRide(s: State, rideId: string): State {
  if (s.rides[rideId].status !== 'arrived') return s; // 멱등 ①
  const onboard = bookingsOf(s, rideId).filter((b) => ['boarded', 'arrival_confirmed', 'disputed'].includes(b.status));
  if (onboard.some((b) => b.status === 'boarded')) return s;
  if (onboard.some((b) => b.status === 'disputed')) return setRide(s, rideId, { status: 'held' });
  return countRide(s, rideId);
}

/** 시간 경과 처리: 응답 기한 지난 신청 종료, 24시간 무응답 자동 확인 */
function applyTimeouts(s: State): State {
  for (const b of Object.values(s.bookings)) {
    const ride = s.rides[b.rideId];
    if (b.status === 'requested' && ride.departAt <= s.now) {
      s = setBooking(s, b.id, { status: 'expired' });
      s = notify(s, b.riderId, '운전자 응답이 없어 신청이 종료되었어요', { screen: 'X1', bookingId: b.id });
    }
  }
  for (const ride of Object.values(s.rides)) {
    if (ride.status !== 'arrived' || s.now < (ride.arrivedAt ?? 0) + AUTO_CONFIRM_MS) continue;
    for (const b of bookingsOf(s, ride.id)) {
      if (b.status === 'boarded') s = setBooking(s, b.id, { status: 'arrival_confirmed', autoConfirmed: true });
    }
    s = settleRide(s, ride.id);
  }
  return s;
}

// ---------- reducer ----------

export function reduce(s: State, a: Action): State {
  return applyTimeouts(step(s, a));
}

function step(s: State, a: Action): State {
  switch (a.type) {
    case 'reset':
      return seed(a.now);

    case 'tick':
      return { ...s, now: s.now + a.ms, clockOffset: s.clockOffset + a.ms };

    case 'signUp': {
      const email = a.email.trim().toLowerCase();
      const nickname = a.nickname.trim();
      if (!isSchoolEmail(email) || findUserByEmail(s, email) || !nickname || nicknameTaken(s, nickname)) return s;
      let id: string;
      [s, id] = nextId(s, 'u');
      return { ...s, lastId: id, users: { ...s.users, [id]: { id, nickname, email, kind: 'student', noShowCount: 0, up: 0, down: 0 } } };
    }

    case 'requestRegistration': {
      if (!s.users[a.userId] || s.vehicles[a.userId] || s.registrations[a.userId]?.status === 'pending') return s;
      return { ...s, registrations: { ...s.registrations, [a.userId]: { userId: a.userId, status: 'pending', requestedAt: s.now } } };
    }

    case 'reviewRegistration': {
      const r = s.registrations[a.userId];
      if (r?.status !== 'pending') return s;
      s = {
        ...s,
        registrations: { ...s.registrations, [a.userId]: { ...r, status: a.approve ? 'approved' : 'rejected', reviewedAt: s.now, reason: a.approve ? undefined : REJECT_REASON } },
        vehicles: a.approve ? { ...s.vehicles, [a.userId]: { driverId: a.userId, ...REG_SAMPLE } } : s.vehicles,
      };
      return notify(s, a.userId, a.approve ? '차량 등록이 승인됐어요' : '차량 등록이 반려됐어요', { screen: 'D1' });
    }

    case 'subscribe': {
      if (isSubscribed(s, a.userId) || s.users[a.userId]?.kind !== 'student') return s;
      let id: string;
      [s, id] = nextId(s, 'sp');
      s = {
        ...s,
        subscriptions: { ...s.subscriptions, [a.userId]: { userId: a.userId, startAt: s.now, endAt: s.now + SUB_DAYS * DAY, autoRenew: true } },
        subPayments: [...s.subPayments, { id, userId: a.userId, amount: SUB_PRICE, at: s.now }],
      };
      return s;
    }

    case 'toggleAutoRenew': {
      const sub = s.subscriptions[a.userId];
      if (!sub || !isSubscribed(s, a.userId)) return s;
      return { ...s, subscriptions: { ...s.subscriptions, [a.userId]: { ...sub, autoRenew: !sub.autoRenew } } };
    }

    case 'postRide': {
      const v = s.vehicles[a.driverId];
      if (!v || !canPostAt(s, a.departAt) || a.seatsOpen < 1 || a.seatsOpen > v.seats) return s;
      let id: string;
      [s, id] = nextId(s, 'r');
      return {
        ...s,
        lastId: id,
        rides: {
          ...s.rides,
          [id]: { id, driverId: a.driverId, departAt: a.departAt, terminal: a.terminal, stops: stopsFor(a.terminal), seatsOpen: a.seatsOpen, meetAt: a.meetAt?.trim() || PICKUPS[0], status: 'open' },
        },
      };
    }

    case 'cancelRide': {
      if (s.rides[a.rideId]?.status !== 'open') return s;
      s = setRide(s, a.rideId, { status: 'canceled' });
      for (const b of bookingsOf(s, a.rideId)) {
        if (!['requested', 'confirmed', 'boarded'].includes(b.status)) continue; // 출발 전이면 탑승 인증한 사람도 취소
        s = setBooking(s, b.id, { status: 'canceled_by_driver' });
        s = notify(s, b.riderId, '운전자가 운행을 취소했어요', { screen: 'X2', bookingId: b.id });
      }
      return s;
    }

    case 'requestBooking': {
      if (canRequest(s, a.riderId, a.rideId, a.dropoff)) return s;
      let id: string;
      [s, id] = nextId(s, 'b');
      s = {
        ...s,
        lastId: id,
        bookings: { ...s.bookings, [id]: { id, rideId: a.rideId, riderId: a.riderId, pickup: s.rides[a.rideId].meetAt, dropoff: a.dropoff, status: 'requested', createdAt: s.now } },
      };
      return notify(s, s.rides[a.rideId].driverId, `${s.users[a.riderId].nickname}님의 새 탑승 신청`, { screen: 'D5', rideId: a.rideId });
    }

    case 'withdrawBooking':
      return s.bookings[a.bookingId]?.status === 'requested' ? setBooking(s, a.bookingId, { status: 'withdrawn' }) : s;

    case 'acceptBooking': {
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'requested') return s;
      const ride = s.rides[b.rideId];
      if (ride.status !== 'open' || seatsLeft(s, ride) <= 0) return s;
      const used = new Set(bookingsOf(s, ride.id).map((x) => x.code));
      let code: string;
      do {
        let r: number;
        [s, r] = nextRand(s);
        code = String(1000 + (r % 9000));
      } while (used.has(code));
      s = setBooking(s, b.id, { status: 'confirmed', code });
      return notify(s, b.riderId, '예약이 확정되었어요. 탑승 코드를 확인하세요', { screen: 'P6', bookingId: b.id });
    }

    case 'rejectBooking': {
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'requested') return s;
      s = setBooking(s, b.id, { status: 'rejected' });
      return notify(s, b.riderId, '운전자가 신청을 거절했어요', { screen: 'X1', bookingId: b.id });
    }

    case 'cancelBooking': {
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'confirmed' || s.rides[b.rideId].status !== 'open') return s;
      s = setBooking(s, b.id, { status: 'canceled' });
      return notify(s, s.rides[b.rideId].driverId, `${s.users[b.riderId].nickname}님이 예약을 취소했어요`, { screen: 'D5', rideId: b.rideId });
    }

    case 'verifyCode': {
      if (s.rides[a.rideId]?.status !== 'open' || checkCode(s, a.rideId, a.code) !== 'ok') return s;
      const b = bookingsOf(s, a.rideId).find((x) => x.code === a.code)!;
      return setBooking(s, b.id, { status: 'boarded' });
    }

    case 'startRide': {
      const ride = s.rides[a.rideId];
      if (ride?.status !== 'open') return s;
      const bs = bookingsOf(s, ride.id);
      if (!bs.some((b) => b.status === 'boarded')) return s;
      s = setRide(s, ride.id, { status: 'in_progress', startedAt: s.now });
      for (const b of bs) {
        if (b.status === 'confirmed') {
          s = markNoShow(s, b.id);
        } else if (b.status === 'requested') {
          s = setBooking(s, b.id, { status: 'expired' });
          s = notify(s, b.riderId, '운행이 출발해 신청이 종료되었어요', { screen: 'X1', bookingId: b.id });
        }
      }
      return s;
    }

    case 'reportNoShow': {
      // 출발 시각이 지나도 오지 않은 확정 탑승자를 운전자가 신고 (운행 시작 전)
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'confirmed' || s.rides[b.rideId].status !== 'open' || s.now < s.rides[b.rideId].departAt) return s;
      return markNoShow(s, b.id);
    }

    case 'arriveRide': {
      const ride = s.rides[a.rideId];
      if (ride?.status !== 'in_progress') return s;
      s = setRide(s, ride.id, { status: 'arrived', arrivedAt: s.now });
      for (const b of bookingsOf(s, ride.id)) {
        if (b.status === 'boarded') s = notify(s, b.riderId, '운전자가 도착을 알렸어요. 도착을 확인해 주세요', { screen: 'P9', bookingId: b.id });
      }
      return s;
    }

    case 'confirmArrival': {
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'boarded' || s.rides[b.rideId].status !== 'arrived') return s;
      return settleRide(setBooking(s, b.id, { status: 'arrival_confirmed' }), b.rideId);
    }

    case 'dispute': {
      const b = s.bookings[a.bookingId];
      if (b?.status !== 'boarded' || s.rides[b.rideId].status !== 'arrived') return s;
      s = setBooking(s, b.id, { status: 'disputed', disputeReason: a.reason });
      return settleRide(s, b.rideId);
    }

    case 'resolveDispute': {
      if (s.rides[a.rideId]?.status !== 'held') return s;
      const disputed = bookingsOf(s, a.rideId).filter((b) => b.status === 'disputed');
      for (const b of disputed) s = setBooking(s, b.id, { status: 'resolved' });
      s = a.accept ? countRide(s, a.rideId) : setRide(s, a.rideId, { status: 'void' });
      const msg = a.accept ? '이의제기 검토 결과: 실적이 인정되었어요' : '이의제기 검토 결과: 실적이 인정되지 않았어요';
      for (const b of disputed) s = notify(s, b.riderId, msg, { screen: 'X4', bookingId: b.id });
      return a.accept ? s : notify(s, s.rides[a.rideId].driverId, msg, { screen: 'D8' });
    }

    case 'rate': {
      const b = s.bookings[a.bookingId];
      const flag = a.by === 'rider' ? 'riderRated' : 'driverRated';
      if (!b || b[flag] || !['arrival_confirmed', 'resolved'].includes(b.status)) return s;
      s = setBooking(s, b.id, a.by === 'rider' && a.positive !== null ? { [flag]: true, riderRating: a.positive } : { [flag]: true });
      if (a.positive === null) return s;
      const targetId = a.by === 'rider' ? s.rides[b.rideId].driverId : b.riderId;
      const u = s.users[targetId];
      const field = a.positive ? 'up' : 'down';
      return { ...s, users: { ...s.users, [u.id]: { ...u, [field]: u[field] + 1 } } };
    }

    case 'redeem': {
      const item = ITEMS.find((i) => i.id === a.itemId);
      if (!item || s.redemptions.some((r) => r.requestId === a.requestId)) return s; // 같은 요청은 한 번만
      const before = s.points.length;
      s = addPoint(s, { driverId: a.driverId, kind: 'spend', amount: item.points, key: `redeem:${a.requestId}`, memo: `${item.name} 교환` });
      if (s.points.length === before) return s; // 포인트 부족
      let id: string;
      let r: number;
      [s, id] = nextId(s, 'g');
      [s, r] = nextRand(s);
      const hex = r.toString(16).toUpperCase().padStart(8, '0').slice(-8);
      const voucherCode = `DEMO-${hex.slice(0, 4)}-${hex.slice(4)}`;
      return {
        ...s,
        lastId: id,
        redemptions: [...s.redemptions, { id, driverId: a.driverId, itemId: item.id, name: item.name, points: item.points, voucherCode, requestId: a.requestId, at: s.now }],
      };
    }

    case 'readNotifications':
      return { ...s, notifications: s.notifications.map((n) => (n.userId === a.userId ? { ...n, read: true } : n)) };
  }
}
