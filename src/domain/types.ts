export const STATIONS = ['화랑대', '태릉입구', '석계', '공릉', '먹골', '별내'] as const;
export type Station = (typeof STATIONS)[number];

export type UserKind = 'student' | 'staff';
export interface User {
  id: string;
  nickname: string;
  email: string;
  kind: UserKind;
  noShowCount: number;
  up: number;
  down: number;
}

export interface Vehicle {
  driverId: string;
  plate: string;
  model: string;
  color: string;
  seats: number;
}

/** 차량·자격 등록 요청. 승인되면 vehicles에 차량이 생긴다 (시드 차량은 요청 기록 없이 승인 상태) */
export interface Registration {
  userId: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: number;
  reviewedAt?: number;
  reason?: string;
}

export interface Subscription {
  userId: string;
  startAt: number;
  endAt: number;
  autoRenew: boolean;
}

export interface SubPayment {
  id: string;
  userId: string;
  amount: number;
  at: number;
}

export type RideStatus = 'open' | 'in_progress' | 'arrived' | 'completed' | 'held' | 'void' | 'canceled';
export interface Ride {
  id: string;
  driverId: string;
  departAt: number;
  terminal: Station;
  stops: Station[];
  seatsOpen: number;
  /** 운전자가 정한 승차(만남) 장소 — 운전자가 주차한 곳 */
  meetAt: string;
  status: RideStatus;
  startedAt?: number;
  arrivedAt?: number;
  countedAt?: number;
}

export type BookingStatus =
  | 'requested'
  | 'confirmed'
  | 'rejected'
  | 'withdrawn'
  | 'expired'
  | 'canceled'
  | 'canceled_by_driver'
  | 'boarded'
  | 'no_show'
  | 'arrival_confirmed'
  | 'disputed'
  | 'resolved';
export type DisputeReason = '목적지 미도착' | '탑승 불일치' | '기타';
export interface Booking {
  id: string;
  rideId: string;
  riderId: string;
  pickup: string;
  dropoff: Station;
  code?: string;
  status: BookingStatus;
  createdAt: number;
  disputeReason?: DisputeReason;
  autoConfirmed?: boolean;
  riderRated?: boolean;
  driverRated?: boolean;
  /** 탑승자가 운전자에게 준 평가 (true 긍정 · false 부정 · 없음 건너뜀) */
  riderRating?: boolean;
}

export interface PointEntry {
  id: string;
  driverId: string;
  kind: 'earn' | 'spend';
  amount: number;
  key: string;
  at: number;
  memo: string;
}

export interface Redemption {
  id: string;
  driverId: string;
  itemId: string;
  name: string;
  points: number;
  voucherCode: string;
  requestId: string;
  at: number;
}

/** 알림이 가리키는 화면. 상대 폰 자동 등장에도 쓴다 (02 문서 §5). */
export type Target =
  | { screen: 'D5'; rideId: string }
  | { screen: 'P5'; bookingId: string }
  | { screen: 'P6'; bookingId: string }
  | { screen: 'P9'; bookingId: string }
  | { screen: 'D8' }
  | { screen: 'D1' }
  | { screen: 'X1'; bookingId: string }
  | { screen: 'X2'; bookingId: string }
  | { screen: 'X3'; bookingId: string }
  | { screen: 'X4'; bookingId: string };

export interface Notification {
  id: string;
  userId: string;
  text: string;
  target: Target;
  at: number;
  read: boolean;
}

export interface State {
  v: 1;
  now: number;
  clockOffset: number;
  seq: number;
  rng: number;
  /** 마지막으로 만든 엔티티 id. UI가 방금 만든 운행·예약으로 이동할 때 쓴다 */
  lastId?: string;
  users: Record<string, User>;
  vehicles: Record<string, Vehicle>;
  registrations: Record<string, Registration>;
  subscriptions: Record<string, Subscription>;
  subPayments: SubPayment[];
  rides: Record<string, Ride>;
  bookings: Record<string, Booking>;
  completedRides: Record<string, number>;
  points: PointEntry[];
  redemptions: Redemption[];
  notifications: Notification[];
}
