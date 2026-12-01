import type { Booking, Ride, RideStatus, State } from '../domain/types';
import { usePhone } from '../phone';

const seqOf = (id: string) => Number(id.replace(/\D/g, '')) || 0;

/** 내 예약 — 최신 순 */
export const myBookings = (s: State, userId: string): Booking[] =>
  Object.values(s.bookings)
    .filter((b) => b.riderId === userId)
    .sort((a, b) => b.createdAt - a.createdAt || seqOf(b.id) - seqOf(a.id));

/** 운전자의 운행 — 최근 등록 순 */
export const ridesOf = (s: State, driverId: string, statuses?: RideStatus[]): Ride[] =>
  Object.values(s.rides)
    .filter((r) => r.driverId === driverId && (!statuses || statuses.includes(r.status)))
    .sort((a, b) => seqOf(b.id) - seqOf(a.id));

export const latestRideOf = (s: State, driverId: string, statuses?: RideStatus[]): Ride | undefined => ridesOf(s, driverId, statuses)[0];

export function useBooking(id: string) {
  const { s } = usePhone();
  const b = s.bookings[id];
  return { b, ride: s.rides[b.rideId] };
}
