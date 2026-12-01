import type { ComponentType } from 'react';
import { Canceled, DisputeStatus, DriverHome, Ended, Landing, MailAuth, MyPage, NoShow, Notifications, Rate, RiderHome, RoleSelect, Support } from './common';
import { CodeCheck, Driving, Points, PostRide, Posted, Redeem, Requests, VehicleRegister, VehicleStatus, Vouchers } from './driver';
import { Apply, ApplyStatus, ArrivalConfirm, History, MyBookings, Reservation, RideDetail, Search, Subscribe } from './rider';

// 화면 ID는 02 문서의 표와 같다. D3(경로 자동 설정)는 D2 안의 미리보기로 합쳤다.
export const SCREENS: Record<string, ComponentType> = {
  C1: Landing, C2: MailAuth, C3: RoleSelect, C4: RiderHome, C5: DriverHome, C6: MyPage, C7: Support, N: Notifications,
  P1: Subscribe, P2: Search, P3: RideDetail, P4: Apply, P5: ApplyStatus, P6: Reservation, P7: MyBookings, P8: History, P9: ArrivalConfirm, P10: Rate,
  D0: VehicleRegister, D1: VehicleStatus, D2: PostRide, D4: Posted, D5: Requests, D6: CodeCheck, D7: Driving, D8: Points, D9: Redeem, D10: Vouchers,
  X1: Ended, X2: Canceled, X3: NoShow, X4: DisputeStatus,
};
