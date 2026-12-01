# 03. 기술 설계

## 1. 스택 (승인 대상)

| 항목 | 선택 | 이유 |
|---|---|---|
| 빌드 | Vite + React + TypeScript | 화면이 약 30개이고 상태 공유가 필요함. 설정이 가장 적음 |
| 상태 | `useReducer` 하나와 Context. 순수 함수 `reduce(state, action)` | 두 폰이 같은 저장소를 씀. 테스트하기 쉬움 |
| 저장 | localStorage 한 키(`syuber:v1`). 읽기·쓰기는 try/catch로 감싸고 실패하면 시드 데이터로 시작 | 서버 없음 |
| 라우팅 | 라이브러리 없음. 폰마다 `{account, screen, params}` 스택을 둔다 | 폰 2대가 각자 화면 이동을 함 |
| 테스트 | Vitest (도메인 reducer만) | 인수 테스트 중 데이터 규칙을 자동으로 검증 |
| 의존성 | react, react-dom, vite, @vitejs/plugin-react, typescript, vitest | 그 외 라이브러리는 추가하지 않음 |

파일 구조(예정): `src/domain/{types,seed,reduce,routes}.ts`, `src/domain/reduce.test.ts`, `src/screens/*`, `src/App.tsx`(시연 패널과 폰 프레임).

## 2. 데이터 모델

```ts
type Station = '화랑대'|'태릉입구'|'석계'|'공릉'|'먹골'|'별내';

User        { id, nickname, email, kind: 'student'|'staff', noShowCount, ratingsUp, ratingsDown }
Vehicle     { driverId, plate, model, color, seats, status: 'approved' }      // 시드 데이터만
Subscription{ userId, status: 'active'|'expired', startAt, endAt, autoRenew }  // 사용자당 최신 1건
SubPayment  { id, userId, amount, paidAt, note: '시연용 가상 결제' }

Ride   { id, driverId, departAt, terminal: Station, stops: Station[], seatsOpen,
         status: RideStatus, startedAt?, arrivedAt?, completedAt?, countedAt? }
Booking{ id, rideId, riderId, pickup: string /* = 신청 시점의 Ride.meetAt */, dropoff: Station, code?: string,
         status: BookingStatus, disputeReason?, createdAt, arrivedNotifiedAt? }

DriverStats { driverId, completedRides }                                   // N 계산용
PointEntry  { id, driverId, kind: 'earn'|'spend', amount, key: string, at, memo }  // key는 고유
Redemption  { id, driverId, itemId, points, voucherCode, at }
Notification{ id, userId, text, target: {screen, params}, at, read }

Config { SUB_PRICE: 9900, SUB_DAYS: 30, N: 10, REWARD: 5000,
         ITEMS: [{id:'coffee',name:'커피',points:4500},{id:'store',name:'편의점',points:5000},{id:'meal',name:'학식',points:6000}] }
State  { now, users, vehicles, subscriptions, subPayments, rides, bookings,
         driverStats, points, redemptions, notifications, config }
```

- `now`는 실제 시각에 시연 패널로 더한 오프셋(+24시간)을 합친 값이다. 모든 시각 판단은 `state.now`로 한다.
- 포인트 잔액 = `sum(earn) - sum(spend)`. 잔액을 따로 저장하지 않는다(NFR-2).
- 탑승 코드는 운행 안에서 중복되지 않는 4자리다. 테스트에서 같은 값이 나오도록 난수 생성기를 주입할 수 있게 한다.

## 3. 노선 규칙 (`routes.ts`)

```ts
const ROUTES: Record<Station, Station[]> = {
  화랑대:['화랑대'], 태릉입구:['화랑대','태릉입구'], 석계:['화랑대','태릉입구','석계'],
  공릉:['공릉'], 먹골:['먹골'], 별내:['별내'],
};
// 운행 중 정차 목록 = stops 중에서 '탑승' 예약의 dropoff가 있는 역 + 종착역
```

검색: `departAt`의 날짜가 같고, `departAt >= 선택 시각`, `stops`에 하차역이 포함, 운전자가 본인이 아니며, `status === 'open'`인 운행. 확정 예약 수가 `seatsOpen` 이상이면 마감으로 표시한다.

## 4. 상태 전이

### 4.1 구독
```
none ──subscribe──▶ active(endAt = now + SUB_DAYS)
active ──now ≥ endAt──▶ expired        (조회할 때 계산)
active ──toggleAutoRenew──▶ active(autoRenew 반전)   // 실제 갱신 처리는 안 함 (O1)
```
`isSubscribed(user) = sub?.status === 'active' && now < sub.endAt`

### 4.2 운행 (Ride)
```
open ──start(탑승 ≥ 1)──▶ in_progress ──arrive──▶ arrived
arrived ──탑승자 전원 confirmed──▶ completed      (실적 반영, §5)
arrived ──탑승자 중 disputed 있음──▶ held
held ──admin 인정──▶ completed (실적 반영)   |   held ──admin 불인정──▶ void
open ──driverCancel──▶ canceled
```
`full`은 상태값이 아니라 조회할 때 계산한다.

### 4.3 예약 (Booking)
```
requested ──accept(좌석 있음)──▶ confirmed(code 발급)
requested ──reject──▶ rejected
requested ──riderCancel──▶ withdrawn
requested ──now ≥ departAt──▶ expired              (조회할 때 계산, O7)
confirmed ──riderCancel(운행 시작 전)──▶ canceled
confirmed ──운행 취소──▶ canceled_by_driver
confirmed ──verifyCode──▶ boarded
confirmed ──운행 시작 시 미탑승──▶ no_show (User.noShowCount += 1)
boarded ──운행 arrive──▶ (그대로 boarded, arrivedNotifiedAt 기록)
boarded ──confirmArrival | now ≥ arrivedAt+24h──▶ arrival_confirmed
boarded ──dispute──▶ disputed
disputed ──admin 결정──▶ resolved
```
- `request`의 사전 조건: `isSubscribed`, 운행이 open이고 마감이 아님, 같은 운행에 진행 중인 신청이 없음, 본인 운행이 아님.
- 허용되지 않은 상태에서 들어온 액션은 **state를 그대로 반환**한다(오류 문구는 UI가 사전 조건 함수로 판단). 반복 클릭에 대한 멱등성은 이 규칙으로 보장한다.

### 4.4 24시간 자동 확인
`tick`(시연 패널 +24시간, 앱 로드 시 실행) → `arrived` 운행의 `boarded` 예약 중 `now ≥ arrivedAt + 24h`인 것을 `arrival_confirmed`로 바꾸고 완료 여부를 다시 계산한다.

## 5. 실적과 포인트 (핵심)

```ts
function settleRide(s, rideId): State {
  const ride = s.rides[rideId];
  if (ride.status !== 'arrived') return s;                       // 멱등 ①
  const bs = bookingsOf(ride).filter(b => ['boarded','arrival_confirmed','disputed'].includes(b.status));
  if (bs.some(b => b.status === 'boarded')) return s;            // 아직 확인 대기
  if (bs.some(b => b.status === 'disputed')) return setRide(s, rideId, 'held');
  return countRide(s, rideId);
}

function countRide(s, rideId): State {
  if (s.rides[rideId].countedAt) return s;                        // 멱등 ②
  const n = s.driverStats[d].completedRides + 1;
  s = { ...ride: completed, countedAt: now, completedRides: n };
  if (n % N === 0) addPoint(s, { kind:'earn', amount: REWARD, key:`milestone:${d}:${n / N}` });
  return s;
}

function addPoint(s, e) {
  if (s.points.some(p => p.key === e.key)) return s;              // 멱등 ③
  if (e.kind === 'spend' && balance(s, e.driverId) < e.amount) return s;  // 음수 방지
  ...
}
```

- 실적 +1은 `countedAt`, 포인트 지급은 원장의 고유 `key`로 각각 막아서 **이중으로 보호**한다.
- 기프티콘 교환: `redeem(driverId, itemId, requestId)` → `spend` 항목의 key를 `redeem:${requestId}`로 둔다. UI는 시트를 열 때 requestId를 한 번 만들기 때문에, 같은 시트에서 버튼을 여러 번 눌러도 한 번만 차감된다. voucherCode는 `DEMO-XXXX-XXXX` 형식이다.
- 분쟁 인정은 `countRide`, 불인정은 `void`로 처리한다. 두 경우 모두 `disputed` 예약을 `resolved`로 바꾼다.

## 6. 액션 목록

`subscribe, toggleAutoRenew, postRide, cancelRide, requestBooking, withdrawBooking, acceptBooking, rejectBooking, cancelBooking, verifyCode, startRide, markStop, arriveRide, confirmArrival, dispute, resolveDispute(인정|불인정), rate, redeem, tick(+ms), reset`

각 액션은 `reduce` 안에서 사전 조건을 검사한 뒤 알림(Notification)을 함께 만든다. 상대 폰 자동 등장(문서 02 §5)은 reducer가 아닌 App이 처리한다. 마지막 액션에서 생긴 알림의 대상 사용자와 화면을 보고 결정한다.

## 7. 시드 데이터

| 대상 | 내용 |
|---|---|
| 탑승자 B (재학생) | 구독 없음, 평가 👍12 👎0 |
| 운전자 A (재학생) | 차량 승인(5인승, 공개 3석, 가상 번호판), 완료 운행 **9회**, 포인트 0P, 평가 👍20 |
| 운전자 C, D | 검색 결과를 채우는 다른 운행: 오늘 석계행 1건(마감), 공릉행 1건, 내일 별내행 1건 |
| 교수 E | 운전자 전용 계정 (교수 계정의 역할 제한 확인용) |
| 시각 | 운행 출발 시각은 앱 로드 시점을 기준으로 상대값으로 만든다(예: now + 40분) |

[초기화]를 누르면 시드 데이터로 덮어쓴다.
