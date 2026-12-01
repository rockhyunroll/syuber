import { useState } from 'react';
import { AUTO_CONFIRM_MS, DAY, PICKUPS, SUB_DAYS, SUB_PRICE } from '../domain/config';
import { canRequest, isSubscribed } from '../domain/reduce';
import { searchRides, seatsLeft } from '../domain/routes';
import { STATIONS, type DisputeReason, type Station } from '../domain/types';
import { bookingBadge, dayLabel, hhmm, isActiveBooking, when, won, ymd } from '../format';
import { usePhone } from '../phone';
import { liveNow } from '../store';
import { Avatar, Button, Card, Chip, Choice, Empty, Footer, Header, Icon, Row, RouteLine, Sheet } from '../ui';
import { myBookings, useBooking } from './hooks';

// ---------- P1 구독 ----------
export function Subscribe() {
  const { s, me, act, screen, back } = usePhone();
  const [sheet, setSheet] = useState(false);
  const active = isSubscribed(s, me!.id);
  const sub = s.subscriptions[me!.id];
  const confirm = () => {
    act({ type: 'subscribe', userId: me!.id });
    setSheet(false);
    if (screen.p?.returnTo) back(); // 신청 중에 왔으면 신청 화면으로 복귀
  };
  return (
    <>
      <Header title="구독" />
      <div className="body">
        <Card className={active ? '' : 'celebrate'}>
          <Chip tone={active ? 'green' : 'blue'}>{active ? '이용 중' : '탑승자 월 구독'}</Chip>
          <p className="hero" style={{ paddingBottom: 0 }}>{won(SUB_PRICE)} <span className="muted" style={{ fontSize: 16 }}>/ {SUB_DAYS}일</span></p>
          <p className="muted">기간 동안 카풀 신청 무제한 · 운행마다 내는 요금 없음</p>
        </Card>
        {active ? (
          <Card>
            <Row k="이용 기간" v={`${ymd(sub!.startAt)} ~ ${ymd(sub!.endAt)}`} />
            <Row k="자동 갱신" v={sub!.autoRenew ? '켜짐' : '꺼짐 (만료일까지 이용)'} />
            <Button kind="secondary" onClick={() => act({ type: 'toggleAutoRenew', userId: me!.id })}>
              자동 갱신 {sub!.autoRenew ? '끄기' : '켜기'}
            </Button>
          </Card>
        ) : (
          <Card>
            <p className="section-title" style={{ marginTop: 0 }}>구독하면</p>
            <p className="small">✓ 검색한 카풀에 바로 참여 신청</p>
            <p className="small">✓ 운전자가 수락하면 즉시 예약 확정</p>
            <p className="small">✓ 운전자에게 따로 돈을 주지 않아요</p>
          </Card>
        )}
        <p className="small muted"><span className="demo-tag">시연용</span> 가격 · 주기는 발표용 예시이며 실제 결제는 일어나지 않아요.</p>
      </div>
      {!active && (
        <Footer>
          <Button onClick={() => setSheet(true)}>구독 시작하기</Button>
        </Footer>
      )}
      {sheet && (
        <Sheet title="결제 확인" onClose={() => setSheet(false)}>
          <Row k="상품" v={`탑승자 구독 ${SUB_DAYS}일`} />
          <Row k="금액" v={won(SUB_PRICE)} />
          <div className="notice warn"><span className="demo-tag">시연용</span> 가상 결제예요. 실제로 결제되지 않습니다.</div>
          <Button onClick={confirm}>확인</Button>
          <Button kind="ghost" onClick={() => setSheet(false)}>취소</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- P2 카풀 찾기 ----------
type Sort = '출발 시각순' | '평가순';
export function Search() {
  const { s, me, push } = usePhone();
  const [day, setDay] = useState<'오늘' | '내일'>('오늘');
  const [time, setTime] = useState(hhmm(s.now));
  const [dropoff, setDropoff] = useState<Station | null>(null);
  const [sort, setSort] = useState<Sort>('출발 시각순');
  const date = s.now + (day === '내일' ? DAY : 0);
  const [h, m] = time.split(':').map(Number);
  const from = new Date(date).setHours(h || 0, m || 0, 0, 0);
  let rides = searchRides(s, { date, from, dropoff: dropoff ?? undefined, viewerId: me!.id });
  if (sort === '평가순') rides = [...rides].sort((a, b) => s.users[b.driverId].up - s.users[a.driverId].up);
  return (
    <>
      <Header title="카풀 찾기" />
      <div className="body">
        <div className="between">
          <Choice label="날짜" options={['오늘', '내일'] as const} value={day} onChange={(d) => { setDay(d); setTime(d === '오늘' ? hhmm(s.now) : '00:00'); }} />
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center' }}>
            <span className="small muted">이후</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={{ padding: '8px 10px' }} aria-label="출발 시각 이후" />
          </label>
        </div>
        <Choice label="하차역" options={STATIONS} value={dropoff} onChange={(v) => setDropoff(v === dropoff ? null : v)} />
        <div className="between">
          <span className="small muted">{rides.length}건</span>
          <Choice label="정렬" options={['출발 시각순', '평가순'] as const} value={sort} onChange={setSort} />
        </div>
        {rides.length === 0 && <Empty text="조건에 맞는 운행이 없어요" />}
        {rides.map((r) => {
          const left = seatsLeft(s, r);
          const d = s.users[r.driverId];
          return (
            <Card key={r.id} className={left <= 0 ? 'dim' : ''} onClick={() => push('P3', { rideId: r.id })}>
              <div className="between">
                <span className="title">{hhmm(r.departAt)} 출발</span>
                {left <= 0 ? <Chip tone="gray">마감</Chip> : <Chip tone="blue">잔여 {left}석</Chip>}
              </div>
              <p>학교 → {r.stops.join(' → ')}</p>
              <p className="small muted">{d.nickname} · 👍 {d.up} 👎 {d.down}</p>
            </Card>
          );
        })}
      </div>
    </>
  );
}

// ---------- P3 카풀 상세 ----------
export function RideDetail() {
  const { s, me, screen, push } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const d = s.users[r.driverId];
  const v = s.vehicles[r.driverId];
  const left = seatsLeft(s, r);
  const mine = myBookings(s, me!.id).find((b) => b.rideId === r.id && isActiveBooking(b));
  const err = canRequest(s, me!.id, r.id);
  const blocked = err === 'full' || err === 'closed' || err === 'own_ride' || err === 'staff';
  return (
    <>
      <Header title="카풀 상세" />
      <div className="body">
        <Card>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Avatar name={d.nickname} />
            <div>
              <p className="title">{d.nickname}</p>
              <p className="small muted">긍정 {d.up} · 부정 {d.down}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="between">
            <div>
              <p className="title">{v.color} {v.model}</p>
              <p className="small muted">번호판은 예약 확정 후 공개돼요</p>
            </div>
            <Icon name="car" size={30} />
          </div>
        </Card>
        <p className="section-title">경로</p>
        <RouteLine stops={r.stops} terminal={r.terminal} start={`${dayLabel(r.departAt, s.now)} ${hhmm(r.departAt)} 출발`} />
        <Card>
          <Row k="잔여 좌석" v={<b>{Math.max(left, 0)}석 / {r.seatsOpen}석</b>} />
        </Card>
        <div className="notice">승차 장소는 신청할 때 골라요</div>
      </div>
      <Footer>
        {mine ? (
          <Button kind="secondary" onClick={() => push('P5', { bookingId: mine.id })}>신청 현황 보기</Button>
        ) : (
          <Button disabled={blocked} onClick={() => push('P4', { rideId: r.id })}>
            {err === 'full' ? '좌석 마감' : err === 'closed' ? '모집 종료' : '참여 신청하기'}
          </Button>
        )}
      </Footer>
    </>
  );
}

// ---------- P4 참여 신청 ----------
export function Apply() {
  const { s, me, screen, act, push, replace, tab } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const [pickup, setPickup] = useState<string | null>(screen.p?.pickup ?? null);
  const [dropoff, setDropoff] = useState<Station | null>((screen.p?.dropoff as Station) ?? (r.stops.length === 1 ? r.terminal : null));
  const [needSub, setNeedSub] = useState(false);
  const [err, setErr] = useState('');
  const submit = () => {
    const e = canRequest({ ...s, now: liveNow(s) }, me!.id, r.id, dropoff!);
    if (e === 'not_subscribed') return setNeedSub(true);
    if (e === 'full' || e === 'closed') return setErr('방금 좌석이 마감됐어요');
    if (e) return setErr('신청할 수 없는 운행이에요');
    act({ type: 'requestBooking', riderId: me!.id, rideId: r.id, pickup: pickup!, dropoff: dropoff! });
    replace('P5', { rideId: r.id });
  };
  return (
    <>
      <Header title="참여 신청" />
      <div className="body">
        <Card>
          <p className="title">{when(r.departAt, s.now)} 출발</p>
          <p className="small muted">학교 → {r.stops.join(' → ')} · {s.users[r.driverId].nickname}</p>
        </Card>
        <p className="section-title">승차 장소 (교내)</p>
        <Choice label="승차 장소" options={PICKUPS} value={pickup} onChange={setPickup} />
        <p className="section-title">하차역</p>
        <Choice label="하차역" options={r.stops} value={dropoff} onChange={setDropoff} />
        <div className="notice">운전자가 수락하면 바로 <b>예약 확정</b>돼요. 구독으로 이용하므로 운행마다 내는 요금은 없어요.</div>
        {err && (
          <p className="err" role="alert">
            {err} <button className="btn ghost" style={{ width: 'auto', padding: 0 }} onClick={() => tab('P2')}>다른 카풀 찾기</button>
          </p>
        )}
      </div>
      <Footer>
        <Button disabled={!pickup || !dropoff} onClick={submit}>탑승 신청하기</Button>
      </Footer>
      {needSub && (
        <Sheet title="구독이 필요해요" onClose={() => setNeedSub(false)}>
          <p className="muted">카풀 신청은 구독 중인 탑승자만 할 수 있어요. 구독하면 이 화면으로 돌아와요.</p>
          <Button onClick={() => { setNeedSub(false); replace('P4', { rideId: r.id, pickup: pickup!, dropoff: dropoff! }); push('P1', { returnTo: 'P4' }); }}>구독하러 가기</Button>
          <Button kind="ghost" onClick={() => setNeedSub(false)}>닫기</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- P5 신청 현황 ----------
export function ApplyStatus() {
  const { s, me, screen, act, push, replace } = usePhone();
  const id = screen.p?.bookingId ?? myBookings(s, me!.id).find((b) => b.rideId === screen.p?.rideId)?.id;
  if (!id) return <Empty text="신청 내역이 없어요" />;
  const b = s.bookings[id];
  const ride = s.rides[b.rideId];
  const step = b.status === 'requested' ? 1 : ['confirmed', 'boarded', 'arrival_confirmed', 'disputed', 'resolved'].includes(b.status) ? 3 : 0;
  if (step === 0) {
    const target = ['rejected', 'withdrawn', 'expired'].includes(b.status) ? 'X1' : b.status === 'no_show' ? 'X3' : 'X2';
    return (
      <>
        <Header title="신청 현황" />
        <div className="body">
          <Chip tone="gray">{bookingBadge(s, b)[0]}</Chip>
          <Button kind="secondary" onClick={() => replace(target, { bookingId: id })}>자세히 보기</Button>
        </div>
      </>
    );
  }
  return (
    <>
      <Header title="신청 현황" />
      <div className="body">
        <div className="steps">
          <span className="on">신청</span>
          <span className={step === 3 ? 'on' : ''}>운전자 수락</span>
          <span className={step === 3 ? 'on' : ''}>예약 확정</span>
        </div>
        <Card>
          <Chip tone={bookingBadge(s, b)[1]}>{bookingBadge(s, b)[0]}</Chip>
          <Row k="출발" v={when(ride.departAt, s.now)} />
          <Row k="승차 장소" v={b.pickup} />
          <Row k="하차역" v={b.dropoff} />
          <Row k="운전자" v={s.users[ride.driverId].nickname} />
        </Card>
        {step === 1 && <div className="notice">운전자의 수락을 기다리고 있어요. 출발 시각까지 응답이 없으면 신청이 종료돼요.</div>}
      </div>
      <Footer>
        {step === 1 ? (
          <Button kind="danger" onClick={() => { act({ type: 'withdrawBooking', bookingId: id }); replace('X1', { bookingId: id }); }}>신청 취소</Button>
        ) : (
          <Button onClick={() => push('P6', { bookingId: id })}>예약 상세 · 탑승 코드</Button>
        )}
      </Footer>
    </>
  );
}

// ---------- P6 예약 확정 ----------
export function Reservation() {
  const { s, screen, act, push, replace } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const [ask, setAsk] = useState(false);
  const v = s.vehicles[ride.driverId];
  const [label, tone] = bookingBadge(s, b);
  const canCancel = b.status === 'confirmed' && ride.status === 'open';
  const canArrive = b.status === 'boarded' && ride.status === 'arrived';
  const revealed = !!b.code; // 수락받아 코드가 발급된 예약만 번호판 공개
  return (
    <>
      <Header title="예약 상세" />
      <div className="body">
        <Chip tone={tone}>{label}</Chip>
        <Card>
          <Row k="출발" v={when(ride.departAt, s.now)} />
          <Row k="하차역" v={b.dropoff} />
          <Row k="운전자" v={s.users[ride.driverId].nickname} />
          <Row k="차량" v={`${v.color} ${v.model} · ${revealed ? v.plate : '확정 후 공개'}`} />
        </Card>
        <Card>
          <p className="small muted">만남 장소</p>
          <p className="title">📍 {b.pickup}</p>
        </Card>
        {b.code && ['confirmed', 'boarded'].includes(b.status) && (
          <Card>
            <p className="small muted" style={{ textAlign: 'center' }}>탑승할 때 운전자에게 보여 주세요</p>
            <p className="code" aria-label={`탑승 코드 ${b.code}`}>{b.code}</p>
            {b.status === 'boarded' && <Chip tone="green">탑승 확인됨</Chip>}
          </Card>
        )}
      </div>
      <Footer>
        {(b.status === 'boarded' || canArrive) && (
          <Button disabled={!canArrive} onClick={() => push('P9', { bookingId: b.id })}>
            {canArrive ? '도착 확인하기' : '운전자가 도착을 알리면 활성화돼요'}
          </Button>
        )}
        {canCancel && <Button kind="danger" onClick={() => setAsk(true)}>예약 취소</Button>}
      </Footer>
      {ask && (
        <Sheet title="예약을 취소할까요?" onClose={() => setAsk(false)}>
          <p className="muted">취소하면 좌석이 다른 탑승자에게 열려요. 구독 이용이라 환불할 금액은 없어요.</p>
          <Button kind="danger" onClick={() => { act({ type: 'cancelBooking', bookingId: b.id }); replace('X2', { bookingId: b.id }); }}>예약 취소</Button>
          <Button kind="ghost" onClick={() => setAsk(false)}>돌아가기</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- P7 내 예약 ----------
export function MyBookings() {
  const { s, me, push, tab } = usePhone();
  const [t, setT] = useState<'진행 중' | '지난 예약'>('진행 중');
  const list = myBookings(s, me!.id).filter((b) => (t === '진행 중') === isActiveBooking(b));
  const open = (id: string, status: string) =>
    push(status === 'requested' ? 'P5' : status === 'disputed' ? 'X4' : 'P6', { bookingId: id });
  return (
    <>
      <Header title="내 예약" />
      <div className="body">
        <Choice label="예약 구분" options={['진행 중', '지난 예약'] as const} value={t} onChange={setT} />
        {list.length === 0 && <Empty text="예약이 없어요" action={<Button kind="secondary" onClick={() => tab('P2')}>카풀 찾기</Button>} />}
        {list.map((b) => {
          const ride = s.rides[b.rideId];
          const [label, tone] = bookingBadge(s, b);
          return (
            <Card key={b.id} onClick={() => open(b.id, b.status)}>
              <div className="between">
                <Chip tone={tone}>{label}</Chip>
                <span className="small muted">{when(ride.departAt, s.now)}</span>
              </div>
              <p className="title">학교 → {b.dropoff}</p>
              <p className="small muted">운전자 {s.users[ride.driverId].nickname}</p>
            </Card>
          );
        })}
      </div>
    </>
  );
}

// ---------- P8 이용 내역 ----------
export function History() {
  const { s, me } = usePhone();
  const [t, setT] = useState<'구독 결제 내역' | '지난 탑승'>('구독 결제 내역');
  const pays = s.subPayments.filter((p) => p.userId === me!.id).reverse();
  const rides = myBookings(s, me!.id).filter((b) => !isActiveBooking(b));
  return (
    <>
      <Header title="이용 내역" />
      <div className="body">
        <Choice label="내역 구분" options={['구독 결제 내역', '지난 탑승'] as const} value={t} onChange={setT} />
        {t === '구독 결제 내역' && (pays.length === 0 ? <Empty text="결제 내역이 없어요" /> : pays.map((p) => (
          <Card key={p.id}>
            <div className="between"><b>탑승자 구독 {SUB_DAYS}일</b><b>{won(p.amount)}</b></div>
            <p className="small muted">{ymd(p.at)} · 결제 완료 <span className="demo-tag">가상</span></p>
          </Card>
        )))}
        {t === '지난 탑승' && (rides.length === 0 ? <Empty text="지난 탑승이 없어요" /> : rides.map((b) => {
          const [label, tone] = bookingBadge(s, b);
          return (
            <Card key={b.id}>
              <div className="between"><b>학교 → {b.dropoff}</b><Chip tone={tone}>{label}</Chip></div>
              <p className="small muted">{ymd(s.rides[b.rideId].departAt)} · {s.users[s.rides[b.rideId].driverId].nickname}</p>
            </Card>
          );
        }))}
      </div>
    </>
  );
}

// ---------- P9 도착 확인 ----------
const REASONS = ['목적지 미도착', '탑승 불일치', '기타'] as const;
export function ArrivalConfirm() {
  const { s, screen, act, replace } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState<DisputeReason | null>(null);
  const pending = b.status === 'boarded' && ride.status === 'arrived';
  const leftH = Math.max(0, Math.ceil(((ride.arrivedAt ?? s.now) + AUTO_CONFIRM_MS - s.now) / 3_600_000));
  if (!pending) {
    return (
      <>
        <Header title="도착 확인" />
        <div className="body">
          <Chip tone={bookingBadge(s, b)[1]}>{bookingBadge(s, b)[0]}</Chip>
          <p className="hero">{b.autoConfirmed ? '24시간이 지나 자동으로 확인됐어요' : b.status === 'boarded' ? '아직 도착 전이에요' : '처리가 끝난 운행이에요'}</p>
        </div>
        {b.status === 'arrival_confirmed' && !b.riderRated && (
          <Footer><Button onClick={() => replace('P10', { bookingId: b.id, by: 'rider' })}>평가하기</Button></Footer>
        )}
      </>
    );
  }
  return (
    <>
      <Header title="도착 확인" />
      <div className="body">
        <p className="hero">운전자가 {b.dropoff}에<br />도착했다고 알렸어요</p>
        <Card>
          <Row k="경로" v={`학교 → ${b.dropoff}`} />
          <Row k="운전자" v={s.users[ride.driverId].nickname} />
          <Row k="남은 시간" v={`${leftH}시간 (무응답 시 자동 확인)`} />
        </Card>
        <div className="notice">확인하면 운전자의 완료 운행 실적에 반영돼요.</div>
      </div>
      <Footer>
        <Button onClick={() => { act({ type: 'confirmArrival', bookingId: b.id }); replace('P10', { bookingId: b.id, by: 'rider' }); }}>도착 확인</Button>
        <Button kind="ghost" onClick={() => setDisputing(true)}>이의 제기</Button>
      </Footer>
      {disputing && (
        <Sheet title="이의 제기" onClose={() => setDisputing(false)}>
          <Choice label="사유" options={REASONS} value={reason} onChange={setReason} />
          <p className="small muted">접수하면 관리자가 결정할 때까지 운전자 실적이 보류돼요.</p>
          <Button kind="danger" disabled={!reason} onClick={() => { act({ type: 'dispute', bookingId: b.id, reason: reason! }); replace('X4', { bookingId: b.id }); }}>접수</Button>
        </Sheet>
      )}
    </>
  );
}
