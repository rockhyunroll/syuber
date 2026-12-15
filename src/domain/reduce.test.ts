import { describe, expect, test } from 'vitest';
import { DAY, HOUR, MIN, REG_SAMPLE, REJECT_REASON } from './config';
import { reduce, balance, canRequest, checkCode, isSubscribed, type Action } from './reduce';
import { activeStops, searchRides, stopsFor } from './routes';
import { DRIVER, RIDER, PROF, VETERAN, seed, upgrade } from './seed';
import type { State } from './types';

const T0 = new Date('2026-12-01T09:00:00+09:00').getTime();
const run = (s: State, ...as: Action[]) => as.reduce(reduce, s);
const RIDER2 = 'u-x'; // 시드에서 이미 구독 중

/** 구독 → 운행 등록(석계) → 신청 → 수락 까지 */
function confirmed(dropoff: '태릉입구' | '석계' = '태릉입구') {
  let s = run(seed(T0), { type: 'subscribe', userId: RIDER }, { type: 'postRide', driverId: DRIVER, departAt: T0 + 30 * MIN, terminal: '석계', seatsOpen: 3 });
  const rideId = s.lastId!;
  s = run(s, { type: 'requestBooking', riderId: RIDER, rideId, dropoff });
  const bookingId = s.lastId!;
  s = run(s, { type: 'acceptBooking', bookingId });
  return { s, rideId, bookingId };
}

/** 확정 → 코드 인증 → 출발 → 도착 */
function arrived() {
  const c = confirmed();
  const s = run(c.s, { type: 'verifyCode', rideId: c.rideId, code: c.s.bookings[c.bookingId].code! }, { type: 'startRide', rideId: c.rideId }, { type: 'arriveRide', rideId: c.rideId });
  return { ...c, s };
}

/** 탑승자 2명(RIDER, RIDER2)이 탄 운행을 도착까지 */
function arrivedTwo() {
  const c = confirmed();
  let s = run(c.s, { type: 'requestBooking', riderId: RIDER2, rideId: c.rideId, dropoff: '석계' });
  const b2 = s.lastId!;
  s = run(s, { type: 'acceptBooking', bookingId: b2 });
  s = run(
    s,
    { type: 'verifyCode', rideId: c.rideId, code: s.bookings[c.bookingId].code! },
    { type: 'verifyCode', rideId: c.rideId, code: s.bookings[b2].code! },
    { type: 'startRide', rideId: c.rideId },
    { type: 'arriveRide', rideId: c.rideId },
  );
  return { s, rideId: c.rideId, b1: c.bookingId, b2 };
}

describe('가입', () => {
  test('학교 메일 + 새 닉네임이면 재학생 계정 생성', () => {
    const s = run(seed(T0), { type: 'signUp', email: ' New@Syuin.AC.kr ', nickname: '새친구' });
    expect(s.users[s.lastId!]).toMatchObject({ email: 'new@syuin.ac.kr', nickname: '새친구', kind: 'student' });
  });

  test('다른 도메인·기존 메일·중복 닉네임·빈 닉네임은 거부', () => {
    const s0 = seed(T0);
    for (const [email, nickname] of [['a@gmail.com', 'x'], ['freshman@syuin.ac.kr', 'y'], ['b@syuin.ac.kr', '카풀러1'], ['c@syuin.ac.kr', '  ']]) {
      expect(run(s0, { type: 'signUp', email, nickname })).toEqual(s0);
    }
  });
});

describe('구독', () => {
  test('AT-S2 미구독이면 신청이 만들어지지 않는다', () => {
    let s = run(seed(T0), { type: 'postRide', driverId: DRIVER, departAt: T0 + 30 * MIN, terminal: '석계', seatsOpen: 3 });
    const rideId = s.lastId!;
    expect(canRequest(s, RIDER, rideId, '석계')).toBe('not_subscribed');
    const before = Object.keys(s.bookings).length;
    s = run(s, { type: 'requestBooking', riderId: RIDER, rideId, dropoff: '석계' });
    expect(Object.keys(s.bookings).length).toBe(before);
  });

  test('AT-S3 구독하면 30일 활성 + 결제 내역 1건', () => {
    const s = run(seed(T0), { type: 'subscribe', userId: RIDER });
    expect(isSubscribed(s, RIDER)).toBe(true);
    expect(s.subscriptions[RIDER].endAt).toBe(T0 + 30 * DAY);
    expect(s.subPayments).toHaveLength(1);
  });

  test('AT-S4 활성 구독에서 다시 구독해도 변화 없음', () => {
    const s1 = run(seed(T0), { type: 'subscribe', userId: RIDER });
    const s2 = run(s1, { type: 'subscribe', userId: RIDER });
    expect(s2.subPayments).toHaveLength(1);
    expect(s2.subscriptions[RIDER]).toEqual(s1.subscriptions[RIDER]);
  });

  test('AT-S5 31일 뒤에는 만료되어 신청 차단', () => {
    let s = run(seed(T0), { type: 'subscribe', userId: RIDER }, { type: 'tick', ms: 31 * DAY });
    expect(isSubscribed(s, RIDER)).toBe(false);
    s = run(s, { type: 'postRide', driverId: DRIVER, departAt: s.now + HOUR, terminal: '공릉', seatsOpen: 3 });
    expect(canRequest(s, RIDER, s.lastId!, '공릉')).toBe('not_subscribed');
  });

  test('교수 계정은 구독·신청 불가', () => {
    const s = run(seed(T0), { type: 'subscribe', userId: PROF });
    expect(isSubscribed(s, PROF)).toBe(false);
    expect(canRequest(s, PROF, 'r-gong', '공릉')).toBe('staff');
  });
});

describe('노선·검색', () => {
  test('AT-R1 정차역 자동 구성', () => {
    expect(stopsFor('석계')).toEqual(['화랑대', '태릉입구', '석계']);
    expect(stopsFor('태릉입구')).toEqual(['화랑대', '태릉입구']);
    expect(stopsFor('공릉')).toEqual(['공릉']);
    expect(stopsFor('먹골')).toEqual(['먹골']);
    expect(stopsFor('별내')).toEqual(['별내']);
  });

  test('AT-R2 화랑대·태릉입구로 검색하면 석계행(과 그 역 종착)만 나온다', () => {
    const s = seed(T0);
    for (const stop of ['화랑대', '태릉입구'] as const) {
      const found = searchRides(s, { date: T0, from: T0, dropoff: stop, viewerId: RIDER });
      expect(found.every((r) => r.stops.includes(stop))).toBe(true);
      expect(new Set(found.map((r) => r.terminal))).toEqual(new Set(['석계', '태릉입구', ...(stop === '화랑대' ? ['화랑대'] : [])]));
    }
    const gong = searchRides(s, { date: T0, from: T0, dropoff: '공릉', viewerId: RIDER });
    expect(gong.length).toBeGreaterThan(2);
    expect(gong.every((r) => r.terminal === '공릉')).toBe(true);
  });

  test('어느 하차역을 골라도 오늘 운행이 여러 개 보인다', () => {
    const s = seed(T0);
    for (const st of ['화랑대', '태릉입구', '석계', '공릉', '먹골', '별내'] as const) {
      expect(searchRides(s, { date: T0, from: T0, dropoff: st, viewerId: RIDER }).length).toBeGreaterThanOrEqual(4);
    }
  });

  test('AT-R3 선택 시각 이전 출발·본인 운행·다른 날짜 제외', () => {
    const s = seed(T0);
    const from = T0 + 90 * MIN;
    const later = searchRides(s, { date: T0, from, viewerId: RIDER });
    expect(later.length).toBeGreaterThan(0);
    expect(later.every((r) => r.departAt >= from)).toBe(true);
    expect(searchRides(s, { date: T0, from: T0, viewerId: 'u-c' }).some((r) => r.driverId === 'u-c')).toBe(false);
    const tomorrow = searchRides(s, { date: T0 + DAY, from: T0, viewerId: RIDER });
    expect(tomorrow.map((r) => r.id)).toEqual(expect.arrayContaining(['r-tmr', 'r-tmr2']));
    expect(tomorrow.every((r) => new Date(r.departAt).getDate() === new Date(T0 + DAY).getDate())).toBe(true);
  });

  test('예전 규칙으로 저장된 공릉행도 불러오면 중간역 없이 단독 노선이 된다', () => {
    const old = seed(T0);
    old.rides['r-gong'] = { ...old.rides['r-gong'], stops: ['화랑대', '태릉입구', '공릉'], meetAt: '' };
    const s = upgrade(old);
    expect(s.rides['r-gong'].stops).toEqual(['공릉']);
    expect(s.rides['r-gong'].meetAt).toBe('도서관 앞');
    expect(searchRides(s, { date: T0, from: T0, dropoff: '화랑대', viewerId: RIDER }).some((r) => r.id === 'r-gong')).toBe(false);
  });

  test('며칠 뒤 다시 열면 기존 기록은 두고 지금 기준 운행을 새로 채운다', () => {
    const later = T0 + 3 * DAY;
    const s = upgrade(seed(T0), later);
    expect(s.now).toBe(later);
    expect(s.bookings['b-x']).toBeDefined();
    expect(s.rides['r-full']).toBeDefined();
    expect(searchRides(s, { date: later, from: later, viewerId: RIDER }).length).toBeGreaterThan(0);
    expect(Object.keys(upgrade(seed(T0), T0 + MIN).rides).length).toBe(Object.keys(seed(T0).rides).length); // 아직 남은 운행이 있으면 그대로
  });

  test('신청한 예약의 승차 장소는 운전자가 정한 만남 장소', () => {
    let s = run(seed(T0), { type: 'subscribe', userId: RIDER }, { type: 'requestBooking', riderId: RIDER, rideId: 'r-gong', dropoff: '공릉' });
    expect(s.bookings[s.lastId!].pickup).toBe('정문 버스정류장');
    s = run(s, { type: 'postRide', driverId: DRIVER, departAt: T0 + HOUR, terminal: '석계', seatsOpen: 3, meetAt: '바울관 옆' });
    expect(s.rides[s.lastId!].meetAt).toBe('바울관 옆');
  });

  test('AT-R4 마감 운행은 신청 불가', () => {
    const s = run(seed(T0), { type: 'subscribe', userId: RIDER });
    expect(canRequest(s, RIDER, 'r-full', '석계')).toBe('full');
  });

  test('AT-R5 지난 시각으로는 운행 등록 불가', () => {
    const s0 = seed(T0);
    const s = run(s0, { type: 'postRide', driverId: DRIVER, departAt: T0 - MIN, terminal: '석계', seatsOpen: 3 });
    expect(Object.keys(s.rides)).toHaveLength(Object.keys(s0.rides).length);
  });

  test('공개 좌석은 차량 좌석 수를 넘을 수 없다', () => {
    const s0 = seed(T0);
    const s = run(s0, { type: 'postRide', driverId: DRIVER, departAt: T0 + HOUR, terminal: '석계', seatsOpen: 4 });
    expect(Object.keys(s.rides)).toHaveLength(Object.keys(s0.rides).length);
  });
});

describe('신청·확정·탑승', () => {
  test('AT-B1 중복 신청 불가', () => {
    const { s, rideId } = confirmed();
    expect(canRequest(s, RIDER, rideId, '석계')).toBe('duplicate');
    const s2 = run(s, { type: 'requestBooking', riderId: RIDER, rideId, dropoff: '석계' });
    expect(s2.bookings).toEqual(s.bookings);
  });

  test('AT-B2 수락하면 확정 + 4자리 코드, 운행 안에서 중복 없음', () => {
    const { s, bookingId, rideId } = confirmed();
    expect(s.bookings[bookingId].status).toBe('confirmed');
    expect(s.bookings[bookingId].code).toMatch(/^\d{4}$/);
    let s2 = run(s, { type: 'requestBooking', riderId: RIDER2, rideId, dropoff: '석계' });
    s2 = run(s2, { type: 'acceptBooking', bookingId: s2.lastId! });
    const codes = Object.values(s2.bookings).filter((b) => b.rideId === rideId).map((b) => b.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test('AT-B3 좌석이 0이면 수락 불가', () => {
    let s = run(seed(T0), { type: 'subscribe', userId: RIDER }, { type: 'postRide', driverId: DRIVER, departAt: T0 + HOUR, terminal: '공릉', seatsOpen: 1 });
    const rideId = s.lastId!;
    s = run(s, { type: 'requestBooking', riderId: RIDER, rideId, dropoff: '공릉' });
    const b1 = s.lastId!;
    s = run(s, { type: 'requestBooking', riderId: RIDER2, rideId, dropoff: '공릉' });
    const b2 = s.lastId!;
    s = run(s, { type: 'acceptBooking', bookingId: b1 }, { type: 'acceptBooking', bookingId: b2 });
    expect(s.bookings[b2].status).toBe('requested');
  });

  test('AT-B4 거절하면 rejected + 탑승자 알림(X1)', () => {
    let s = run(seed(T0), { type: 'subscribe', userId: RIDER });
    s = run(s, { type: 'requestBooking', riderId: RIDER, rideId: 'r-gong', dropoff: '공릉' });
    const id = s.lastId!;
    s = run(s, { type: 'rejectBooking', bookingId: id });
    expect(s.bookings[id].status).toBe('rejected');
    expect(s.notifications.at(-1)).toMatchObject({ userId: RIDER, target: { screen: 'X1', bookingId: id } });
  });

  test('AT-B5 코드: 틀리면 변화 없음, 맞으면 탑승, 재입력은 already', () => {
    const { s, rideId, bookingId } = confirmed();
    const code = s.bookings[bookingId].code!;
    const wrong = code === '0000' ? '1111' : '0000';
    expect(checkCode(s, rideId, wrong)).toBe('mismatch');
    expect(run(s, { type: 'verifyCode', rideId, code: wrong })).toEqual(s);
    const s2 = run(s, { type: 'verifyCode', rideId, code });
    expect(s2.bookings[bookingId].status).toBe('boarded');
    expect(checkCode(s2, rideId, code)).toBe('already');
    expect(run(s2, { type: 'verifyCode', rideId, code })).toEqual(s2);
  });

  test('AT-B6 탑승 0명이면 출발 불가, 출발 시 미탑승자는 노쇼', () => {
    const { s, rideId, bookingId } = confirmed();
    expect(run(s, { type: 'startRide', rideId }).rides[rideId].status).toBe('open');
    let s2 = run(s, { type: 'requestBooking', riderId: RIDER2, rideId, dropoff: '석계' });
    const b2 = s2.lastId!;
    s2 = run(s2, { type: 'acceptBooking', bookingId: b2 }, { type: 'verifyCode', rideId, code: s2.bookings[bookingId].code! }, { type: 'startRide', rideId });
    expect(s2.rides[rideId].status).toBe('in_progress');
    expect(s2.bookings[b2].status).toBe('no_show');
    expect(s2.users[RIDER2].noShowCount).toBe(1);
  });

  test('AT-B7 하차자 없는 중간역은 정차 목록에서 빠짐', () => {
    const { s, rideId } = arrived(); // 탑승자는 태릉입구 하차, 종착 석계
    expect(activeStops(s, s.rides[rideId])).toEqual(['태릉입구', '석계']);
  });

  test('AT-B8 운행 시작 후 탑승자 취소 불가', () => {
    const { s, bookingId } = arrived();
    expect(run(s, { type: 'cancelBooking', bookingId })).toEqual(s);
  });

  test('노쇼 신고는 출발 시각이 지난 뒤, 확정 탑승자에게만 한 번', () => {
    const { s, bookingId } = confirmed();
    expect(run(s, { type: 'reportNoShow', bookingId })).toEqual(s); // 출발 전
    const late = run(s, { type: 'tick', ms: 31 * MIN });
    const s2 = run(late, { type: 'reportNoShow', bookingId }, { type: 'reportNoShow', bookingId });
    expect(s2.bookings[bookingId].status).toBe('no_show');
    expect(s2.users[RIDER].noShowCount).toBe(1);
  });

  test('운행 취소 시 확정 예약은 운전자 취소 + 알림', () => {
    const { s, rideId, bookingId } = confirmed();
    const s2 = run(s, { type: 'cancelRide', rideId });
    expect(s2.bookings[bookingId].status).toBe('canceled_by_driver');
    expect(s2.notifications.at(-1)?.target).toEqual({ screen: 'X2', bookingId });
  });

  test('탑승 인증 뒤 운행을 취소해도 탑승자가 탑승 중에 갇히지 않는다', () => {
    const { s, rideId, bookingId } = confirmed();
    const s2 = run(s, { type: 'verifyCode', rideId, code: s.bookings[bookingId].code! }, { type: 'cancelRide', rideId });
    expect(s2.bookings[bookingId].status).toBe('canceled_by_driver');
  });

  test('응답 없이 출발 시각이 지나면 신청 종료', () => {
    let s = run(seed(T0), { type: 'subscribe', userId: RIDER });
    s = run(s, { type: 'requestBooking', riderId: RIDER, rideId: 'r-gong', dropoff: '공릉' });
    const id = s.lastId!;
    s = run(s, { type: 'tick', ms: 2 * HOUR });
    expect(s.bookings[id].status).toBe('expired');
  });
});

describe('실적·포인트 (멱등성)', () => {
  test('AT-P1 도착 확인 → 완료, 실적 9→10, +5,000P', () => {
    const { s, bookingId, rideId } = arrived();
    expect(s.completedRides[DRIVER]).toBe(9);
    const s2 = run(s, { type: 'confirmArrival', bookingId });
    expect(s2.rides[rideId].status).toBe('completed');
    expect(s2.completedRides[DRIVER]).toBe(10);
    expect(s2.points.filter((p) => p.key === `milestone:${DRIVER}:1`)).toHaveLength(1);
    expect(balance(s2, DRIVER)).toBe(5000);
  });

  test('AT-P2 도착 확인 5번 연속 → 한 번만 반영', () => {
    const { s, bookingId } = arrived();
    const a: Action = { type: 'confirmArrival', bookingId };
    const once = run(s, a);
    const five = run(s, a, a, a, a, a);
    expect(five).toEqual(once);
    expect(five.completedRides[DRIVER]).toBe(10);
    expect(balance(five, DRIVER)).toBe(5000);
  });

  test('AT-P3 도착 버튼 반복 → 상태·알림 중복 없음', () => {
    const { s, rideId } = arrived();
    expect(run(s, { type: 'arriveRide', rideId }, { type: 'arriveRide', rideId })).toEqual(s);
  });

  test('AT-P4 2명 중 1명만 확인 → 대기, 두 번째 확인 → +1', () => {
    const { s, rideId, b1, b2 } = arrivedTwo();
    const s1 = run(s, { type: 'confirmArrival', bookingId: b1 });
    expect(s1.rides[rideId].status).toBe('arrived');
    expect(s1.completedRides[DRIVER]).toBe(9);
    const s2 = run(s1, { type: 'confirmArrival', bookingId: b2 });
    expect(s2.completedRides[DRIVER]).toBe(10);
  });

  test('AT-P5 1명 확인 + 1명 이의 → 보류, 인정 → +1 한 번만', () => {
    const { s, rideId, b1, b2 } = arrivedTwo();
    const held = run(s, { type: 'confirmArrival', bookingId: b1 }, { type: 'dispute', bookingId: b2, reason: '목적지 미도착' });
    expect(held.rides[rideId].status).toBe('held');
    expect(held.completedRides[DRIVER]).toBe(9);
    const ok = run(held, { type: 'resolveDispute', rideId, accept: true });
    expect(ok.completedRides[DRIVER]).toBe(10);
    expect(balance(ok, DRIVER)).toBe(5000);
    expect(run(ok, { type: 'resolveDispute', rideId, accept: true })).toEqual(ok);
  });

  test('AT-P6 이의 → 불인정 → void, 실적·포인트 변화 없음', () => {
    const { s, rideId, bookingId } = arrived();
    const v = run(s, { type: 'dispute', bookingId, reason: '기타' }, { type: 'resolveDispute', rideId, accept: false });
    expect(v.rides[rideId].status).toBe('void');
    expect(v.completedRides[DRIVER]).toBe(9);
    expect(balance(v, DRIVER)).toBe(0);
  });

  test('AT-P7 24시간 무응답 → 자동 확인, 다시 +24시간은 변화 없음', () => {
    const { s, bookingId } = arrived();
    const s1 = run(s, { type: 'tick', ms: 24 * HOUR });
    expect(s1.bookings[bookingId]).toMatchObject({ status: 'arrival_confirmed', autoConfirmed: true });
    expect(s1.completedRides[DRIVER]).toBe(10);
    const s2 = run(s1, { type: 'tick', ms: 24 * HOUR });
    expect(s2.completedRides[DRIVER]).toBe(10);
    expect(s2.points).toEqual(s1.points);
    expect(s2.notifications).toEqual(s1.notifications);
  });

  test('AT-P8 10의 배수가 아니면 포인트 없음 (10→11)', () => {
    let s = seed(T0);
    s = { ...s, completedRides: { ...s.completedRides, [DRIVER]: 10 } };
    const c = arrivedFrom(s);
    expect(c.completedRides[DRIVER]).toBe(11);
    expect(balance(c, DRIVER)).toBe(0);
  });

  test('평가는 한 번만, 건너뛰기는 수치 변화 없음', () => {
    const { s, bookingId } = arrived();
    const s1 = run(s, { type: 'confirmArrival', bookingId });
    const up = s1.users[DRIVER].up;
    const s2 = run(s1, { type: 'rate', bookingId, by: 'rider', positive: true }, { type: 'rate', bookingId, by: 'rider', positive: true });
    expect(s2.users[DRIVER].up).toBe(up + 1);
    const s3 = run(s1, { type: 'rate', bookingId, by: 'driver', positive: null });
    expect(s3.users[RIDER]).toEqual(s1.users[RIDER]);
  });
});

/** 임의 시드 상태에서 1명 태우고 완료까지 */
function arrivedFrom(s0: State): State {
  let s = run(s0, { type: 'subscribe', userId: RIDER }, { type: 'postRide', driverId: DRIVER, departAt: T0 + HOUR, terminal: '공릉', seatsOpen: 3 });
  const rideId = s.lastId!;
  s = run(s, { type: 'requestBooking', riderId: RIDER, rideId, dropoff: '공릉' });
  const bookingId = s.lastId!;
  s = run(s, { type: 'acceptBooking', bookingId });
  return run(s, { type: 'verifyCode', rideId, code: s.bookings[bookingId].code! }, { type: 'startRide', rideId }, { type: 'arriveRide', rideId }, { type: 'confirmArrival', bookingId });
}

describe('기프티콘 교환', () => {
  test('기존 유저는 완료 20회 · 10,000P로 시작해 바로 교환할 수 있다', () => {
    const s0 = seed(T0);
    expect(s0.completedRides[VETERAN]).toBe(20);
    expect(balance(s0, VETERAN)).toBe(10000);
    const s = run(s0, { type: 'redeem', driverId: VETERAN, itemId: 'mammoth5', requestId: 'v1' }, { type: 'redeem', driverId: VETERAN, itemId: 'mammoth5', requestId: 'v2' });
    expect(balance(s, VETERAN)).toBe(0);
    expect(run(s, { type: 'redeem', driverId: VETERAN, itemId: 'mammoth5', requestId: 'v3' })).toEqual(s); // 0P로 교환 불가
    expect(balance(run(s0, { type: 'redeem', driverId: VETERAN, itemId: 'mammoth10', requestId: 'v4' }), VETERAN)).toBe(0); // 1만원권 한 장
  });


  const rich = () => run(arrived().s, { type: 'confirmArrival', bookingId: arrived().bookingId });

  test('AT-G1 5,000P에서 매머드커피 5천원권 교환 → 0P, DEMO 코드', () => {
    const s = run(rich(), { type: 'redeem', driverId: DRIVER, itemId: 'mammoth5', requestId: 'req1' });
    expect(balance(s, DRIVER)).toBe(0);
    expect(s.redemptions).toHaveLength(1);
    expect(s.redemptions[0].voucherCode).toMatch(/^DEMO-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  test('AT-G2 같은 requestId 3번 → 차감 1번', () => {
    const a: Action = { type: 'redeem', driverId: DRIVER, itemId: 'mammoth5', requestId: 'req1' };
    const s = run(rich(), a, a, a);
    expect(balance(s, DRIVER)).toBe(0);
    expect(s.redemptions).toHaveLength(1);
  });

  test('AT-G3 포인트 부족이면 변화 없음, 잔액은 음수가 되지 않음', () => {
    const s0 = rich();
    const s2 = run(s0, { type: 'redeem', driverId: DRIVER, itemId: 'mammoth10', requestId: 'req2' }); // 5,000P로 1만원권 불가
    expect(s2).toEqual(s0);
    expect(balance(s2, DRIVER)).toBe(5000);
  });
});

describe('차량·자격 등록', () => {
  const signed = () => {
    const s = run(seed(T0), { type: 'signUp', email: 'newdriver@syuin.ac.kr', nickname: '새운전자' });
    return { s, id: s.lastId! };
  };

  test('요청 → 검토 중, 차량은 아직 없다. 두 번 눌러도 한 건', () => {
    const { s, id } = signed();
    const s1 = run(s, { type: 'requestRegistration', userId: id });
    expect(s1.registrations[id].status).toBe('pending');
    expect(s1.vehicles[id]).toBeUndefined();
    expect(run(s1, { type: 'requestRegistration', userId: id })).toEqual(s1);
  });

  test('승인하면 차량이 생기고 알림이 간다. 같은 승인을 또 해도 그대로', () => {
    const { s, id } = signed();
    const s1 = run(s, { type: 'requestRegistration', userId: id }, { type: 'reviewRegistration', userId: id, approve: true });
    expect(s1.registrations[id].status).toBe('approved');
    expect(s1.vehicles[id]).toEqual({ driverId: id, ...REG_SAMPLE });
    expect(s1.notifications.at(-1)).toMatchObject({ userId: id, target: { screen: 'D1' } });
    expect(run(s1, { type: 'reviewRegistration', userId: id, approve: true })).toEqual(s1);
  });

  test('반려하면 사유가 남고 차량은 없다. 다시 요청하면 검토 중으로 돌아간다', () => {
    const { s, id } = signed();
    const s1 = run(s, { type: 'requestRegistration', userId: id }, { type: 'reviewRegistration', userId: id, approve: false });
    expect(s1.registrations[id]).toMatchObject({ status: 'rejected', reason: REJECT_REASON });
    expect(s1.vehicles[id]).toBeUndefined();
    expect(run(s1, { type: 'requestRegistration', userId: id }).registrations[id].status).toBe('pending');
  });

  test('요청 없이 검토하거나 이미 차량이 있는 계정은 요청할 수 없다', () => {
    const { s, id } = signed();
    expect(run(s, { type: 'reviewRegistration', userId: id, approve: true })).toEqual(s);
    expect(run(seed(T0), { type: 'requestRegistration', userId: DRIVER })).toEqual(seed(T0));
  });
});
