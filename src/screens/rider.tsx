// 탑승자 화면 — 스토리보드 9~13쪽. P1 구독은 11쪽 '결제' 화면 배치를 그대로 쓴다
import { useState } from 'react';
import { AUTO_CONFIRM_MS, SUB_DAYS, SUB_PRICE } from '../domain/config';
import { canRequest, isSubscribed } from '../domain/reduce';
import { searchRides, seatsLeft } from '../domain/routes';
import { STATIONS, type DisputeReason, type Station } from '../domain/types';
import { bookingBadge, dayLabel, hhmm, isActiveBooking, mdw, when, won, ymd } from '../format';
import { usePhone } from '../phone';
import { liveNow } from '../store';
import {
  BottomBar, Button, Card, Chip, CodeBoxes, Empty, Header, Icon, InfoRows, MapBox, Person, PickerBox, Pills, ProgressSteps, Result, Seg, SelectBox, Sheet, Timeline,
} from '../ui';
import { myBookings, useBooking } from './hooks';

// ---------- P1 구독 (11쪽 '결제' 배치) ----------
export function Subscribe() {
  const { s, me, act, screen, back } = usePhone();
  const active = isSubscribed(s, me!.id);
  const sub = s.subscriptions[me!.id];
  const start = () => {
    act({ type: 'subscribe', userId: me!.id });
    if (screen.p?.returnTo) back(); // 신청 중에 왔으면 신청 화면으로 복귀
  };
  return (
    <>
      <Header title={active ? '구독 관리' : '구독'} />
      <div className="body">
        <InfoRows rows={[['상품', '탑승자 구독'], ['기간', active ? `${ymd(sub!.startAt)} ~ ${ymd(sub!.endAt)}` : `${SUB_DAYS}일`], ['혜택', '카풀 신청 무제한']]} />
        {active ? (
          <>
            <p className="label">자동 갱신</p>
            <div className="box between" style={{ justifyContent: 'space-between' }}>
              <span>{sub!.autoRenew ? '켜짐' : '꺼짐 · 만료일까지 이용'}</span>
              <button className="addon" onClick={() => act({ type: 'toggleAutoRenew', userId: me!.id })}>{sub!.autoRenew ? '끄기' : '켜기'}</button>
            </div>
            <div className="notice">운행마다 내는 요금은 없어요. 구독 기간 동안 카풀을 자유롭게 신청하세요.</div>
          </>
        ) : (
          <>
            <p className="label">결제 금액</p>
            <p className="big-num">{won(SUB_PRICE)}</p>
            <p className="label">결제 수단</p>
            <div className="box">
              <Icon name="bank" size={22} />
              <span style={{ flex: 1 }}>연결된 계좌 ····1234</span>
              <span className="demo-tag">가상</span>
            </div>
            <div className="notice">구독하면 {SUB_DAYS}일 동안 카풀을 무제한으로 신청해요. 운행마다 운전자에게 돈을 내지 않아요.</div>
          </>
        )}
      </div>
      {!active && (
        <BottomBar note={<><span className="demo-tag">시연용</span>실제로 결제되지 않는 가상 결제예요</>}>
          <Button onClick={start}>{won(SUB_PRICE)} 구독 시작하기</Button>
        </BottomBar>
      )}
    </>
  );
}

// ---------- P2 카풀 찾기 ----------
type Sort = '출발 시각순' | '평가순';
/** 로컬 날짜 YYYY-MM-DD (toISOString은 UTC라 자정 무렵 날짜가 어긋난다) */
const ymdIso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function Search() {
  const { s, me, push } = usePhone();
  const [date, setDate] = useState(() => ymdIso(s.now));
  const [time, setTime] = useState(hhmm(s.now));
  const [dropoff, setDropoff] = useState<Station | null>(null);
  const [sort, setSort] = useState<Sort>('출발 시각순');
  const day = new Date(`${date}T00:00:00`).getTime();
  const isToday = new Date(day).toDateString() === new Date(s.now).toDateString();
  const [h, m] = time.split(':').map(Number);
  const from = new Date(day).setHours(h || 0, m || 0, 0, 0);
  let rides = searchRides(s, { date: day, from, dropoff: dropoff ?? undefined, viewerId: me!.id });
  if (sort === '평가순') rides = [...rides].sort((a, b) => s.users[b.driverId].up - s.users[a.driverId].up);
  return (
    <>
      <Header title="카풀 찾기" />
      <div className="body">
        <div className="row-2">
          <PickerBox type="date" label="날짜" icon="calendar" value={date} display={`${isToday ? '오늘 ' : ''}${mdw(day).split(' (')[0]}`}
            onChange={(v) => { setDate(v); setTime(v === ymdIso(s.now) ? hhmm(s.now) : '00:00'); }} />
          <PickerBox type="time" label="출발 시각 이후" icon="clock" value={time} display={`${time} 이후`} onChange={setTime} />
        </div>
        <Pills label="하차역" options={STATIONS} value={dropoff} onChange={(v) => setDropoff(v === dropoff ? null : v)} />
        <div className="between">
          <span className="small muted">{dropoff ? `${dropoff}까지 ` : ''}{rides.length}건</span>
          <button className="text-link" onClick={() => setSort(sort === '출발 시각순' ? '평가순' : '출발 시각순')} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {sort} <Icon name="down" size={18} />
          </button>
        </div>
        {rides.length === 0 && <Empty text="조건에 맞는 운행이 없어요" />}
        {rides.map((r) => {
          const left = seatsLeft(s, r);
          const d = s.users[r.driverId];
          return (
            <Card key={r.id} className={left <= 0 ? 'dim' : ''} onClick={() => push('P3', { rideId: r.id })}>
              <div className="between">
                <span style={{ fontSize: 26, fontWeight: 800 }}>{hhmm(r.departAt)}</span>
                {left <= 0 ? <Chip tone="gray">마감</Chip> : <Chip tone="green">잔여 {left}석</Chip>}
              </div>
              <p style={{ fontSize: 17, fontWeight: 700 }}>{r.stops.join(' · ')}</p>
              <p className="small muted">{d.nickname} · 긍정 {d.up}</p>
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
        <Card><Person name={d.nickname} sub={`긍정 ${d.up} · 부정 ${d.down}`} /></Card>
        <Card>
          <div className="between">
            <div>
              <p className="title">{v.color} {v.model}</p>
              <p className="small muted">번호판은 예약 확정 후 공개돼요</p>
            </div>
            <Icon name="car" size={32} />
          </div>
        </Card>
        <p className="label">경로</p>
        <Timeline
          items={[
            { t: '학교', small: `${dayLabel(r.departAt, s.now) === '오늘' ? '' : dayLabel(r.departAt, s.now) + ' '}${hhmm(r.departAt)} 출발`, state: 'done' },
            ...r.stops.map((st) => ({ t: st, small: st === r.terminal ? '종착역' : '자동 경유', state: st === r.terminal ? ('now' as const) : undefined })),
          ]}
        />
        <Card>
          <div className="between"><span className="sub" style={{ fontSize: 17 }}>잔여 좌석</span><b style={{ fontSize: 19 }}>{Math.max(left, 0)}석 / {r.seatsOpen}석</b></div>
          {/* 시안의 역별 요금 자리 — 구독 모델이라 하차 가능 역으로 표시 */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${r.stops.length}, 1fr)`, gap: 8, marginTop: 8 }}>
            {r.stops.map((st) => (
              <span key={st} style={{ background: '#f2f4f8', borderRadius: 12, padding: '10px 4px', textAlign: 'center' }}>
                <span className="small muted" style={{ display: 'block' }}>{st}</span>
                <b style={{ fontSize: 15 }}>하차 가능</b>
              </span>
            ))}
          </div>
        </Card>
        <div className="notice">승차 장소 · <b>{r.meetAt}</b><br />운전자가 차를 세운 곳으로 가요</div>
      </div>
      <BottomBar>
        {mine ? (
          <Button kind="outline" onClick={() => push('P5', { bookingId: mine.id })}>신청 현황 보기</Button>
        ) : (
          <Button disabled={blocked} onClick={() => push('P4', { rideId: r.id })}>
            {err === 'full' ? '좌석 마감' : err === 'closed' ? '모집 종료' : '참여 신청하기'}
          </Button>
        )}
      </BottomBar>
    </>
  );
}

// ---------- P4 참여 신청 ----------
export function Apply() {
  const { s, me, screen, act, push, replace, tab } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const [dropoff, setDropoff] = useState<Station | null>((screen.p?.dropoff as Station) ?? (r.stops.length === 1 ? r.terminal : null));
  const [needSub, setNeedSub] = useState(false);
  const [err, setErr] = useState('');
  const subscribed = isSubscribed(s, me!.id);
  const submit = () => {
    const e = canRequest({ ...s, now: liveNow(s) }, me!.id, r.id, dropoff!);
    if (e === 'not_subscribed') return setNeedSub(true);
    if (e === 'full' || e === 'closed') return setErr('방금 좌석이 마감됐어요');
    if (e) return setErr('신청할 수 없는 운행이에요');
    act({ type: 'requestBooking', riderId: me!.id, rideId: r.id, dropoff: dropoff! });
    replace('P5', { rideId: r.id });
  };
  return (
    <>
      <Header title="참여 신청" />
      <div className="body">
        <Card>
          <p className="title">{when(r.departAt, s.now)} 출발</p>
          <p className="small muted">학교 → {r.terminal} · {s.users[r.driverId].nickname}</p>
        </Card>
        <p className="label">승차 장소</p>
        <div className="box"><Icon name="pin" size={22} /><span style={{ flex: 1 }}>{r.meetAt}</span><Chip tone="blue">운전자 지정</Chip></div>
        <p className="help">운전자가 차를 세운 곳으로 가요</p>
        <p className="label">하차역</p>
        <SelectBox label="하차역" placeholder="하차역을 골라요" options={r.stops} value={dropoff} onChange={setDropoff} />
        <p className="help">이 운행의 정차역: {r.stops.join(' · ')}</p>
        {/* 시안의 '예상 요금' 자리 */}
        <p className="label">이용 요금</p>
        <p className="big-num" style={{ fontSize: 30 }}>{subscribed ? '구독 이용' : '구독 필요'}</p>
        <div className="notice blue">신청하면 운전자에게 전달돼요. 운전자가 수락하면 바로 예약이 확정돼요.</div>
        {err && (
          <p className="err" role="alert">
            {err} <button className="btn link" style={{ width: 'auto', display: 'inline' }} onClick={() => tab('P2')}>다른 카풀 찾기</button>
          </p>
        )}
      </div>
      <BottomBar>
        <Button disabled={!dropoff} onClick={submit}>탑승 신청하기</Button>
      </BottomBar>
      {needSub && (
        <Sheet title="구독이 필요해요" onClose={() => setNeedSub(false)}>
          <p className="sub">카풀 신청은 구독 중인 탑승자만 할 수 있어요. 구독하면 이 화면으로 돌아와요.</p>
          <Button onClick={() => { setNeedSub(false); replace('P4', { rideId: r.id, dropoff: dropoff! }); push('P1', { returnTo: 'P4' }); }}>구독하러 가기</Button>
          <Button kind="link" onClick={() => setNeedSub(false)}>닫기</Button>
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
  const ended = ['rejected', 'withdrawn', 'expired', 'canceled', 'canceled_by_driver', 'no_show'].includes(b.status);
  if (ended) {
    const target = ['rejected', 'withdrawn', 'expired'].includes(b.status) ? 'X1' : b.status === 'no_show' ? 'X3' : 'X2';
    return (
      <>
        <Header title="신청 현황" />
        <div className="body">
          <Chip tone="gray">{bookingBadge(s, b)[0]}</Chip>
          <Button kind="outline" onClick={() => replace(target, { bookingId: id })}>자세히 보기</Button>
        </div>
      </>
    );
  }
  const accepted = b.status !== 'requested';
  return (
    <>
      <Header title="신청 현황" />
      <div className="body">
        <ProgressSteps steps={['신청', '운전자 수락', '예약 확정']} now={accepted ? 3 : 1} />
        <Chip tone={accepted ? 'green' : 'blue'}>{accepted ? '수락 완료' : '수락 대기'}</Chip>
        <p className="hero" style={{ fontSize: 24 }}>{accepted ? '운전자가 수락했어요' : '운전자의 수락을 기다려요'}</p>
        <p className="lead">{accepted ? '예약이 확정됐어요. 탑승 코드를 확인하세요' : '출발 시각까지 응답이 없으면 신청이 종료돼요'}</p>
        <InfoRows rows={[['승차 장소', b.pickup], ['하차역', b.dropoff], ['출발', when(ride.departAt, s.now)], ['운전자', s.users[ride.driverId].nickname]]} />
      </div>
      <BottomBar>
        {accepted ? (
          <Button onClick={() => push('P6', { bookingId: id })}>예약 확정 보기</Button>
        ) : (
          <Button kind="outline" onClick={() => { act({ type: 'withdrawBooking', bookingId: id }); replace('X1', { bookingId: id }); }}>신청 취소</Button>
        )}
      </BottomBar>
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
      <Header title="예약 확정" />
      <div className="body">
        <Chip tone={tone === 'blue' ? 'green' : tone}>{label}</Chip>
        <p className="lead" style={{ marginTop: 0 }}>구독으로 이용하는 예약이에요</p>
        <InfoRows rows={[['출발', when(ride.departAt, s.now)], ['하차역', b.dropoff], ['운전자 · 차량', `${s.users[ride.driverId].nickname} · ${revealed ? v.plate : '확정 후 공개'}`]]} />
        <MapBox />
        <p style={{ fontSize: 17, fontWeight: 700 }}>만남 장소 · {b.pickup}</p>
        {b.code && ['confirmed', 'boarded'].includes(b.status) && (
          <>
            <p className="label" style={{ marginTop: 0 }}>탑승 코드 {b.status === 'boarded' && <Chip tone="green">탑승 확인됨</Chip>}</p>
            <CodeBoxes code={b.code} />
            <p className="tiny muted center">운전자에게 보여주세요</p>
          </>
        )}
      </div>
      <BottomBar note={nextStep(b.status, ride.status)}>
        <div className="row2">
          <Button kind="danger" disabled={!canCancel} onClick={() => setAsk(true)}>예약 취소</Button>
          <Button disabled={!canArrive} onClick={() => push('P9', { bookingId: b.id })}>도착 확인하기</Button>
        </div>
      </BottomBar>
      {ask && (
        <Sheet title="예약을 취소할까요?" onClose={() => setAsk(false)}>
          <p className="sub">취소하면 좌석이 다른 탑승자에게 열려요. 구독 이용이라 환불할 금액은 없어요.</p>
          <Button kind="danger" onClick={() => { act({ type: 'cancelBooking', bookingId: b.id }); replace('X2', { bookingId: b.id }); }}>예약 취소</Button>
          <Button kind="link" onClick={() => setAsk(false)}>돌아가기</Button>
        </Sheet>
      )}
    </>
  );
}

/** 예약 화면 하단 안내 — 지금 무엇을 기다리는지 */
function nextStep(b: string, ride: string): string | undefined {
  if (b === 'confirmed') return '다음: 만남 장소에서 운전자에게 탑승 코드를 보여 주세요';
  if (b === 'boarded' && ride === 'open') return '탑승 확인됐어요 · 운전자가 출발하면 운행이 시작돼요';
  if (b === 'boarded' && ride === 'in_progress') return '운행 중이에요 · 운전자가 도착을 알리면 [도착 확인하기]가 켜져요';
  if (b === 'boarded' && ride === 'arrived') return '도착했어요 · [도착 확인하기]를 눌러 주세요';
  return undefined;
}

// ---------- P7 내 예약 ----------
export function MyBookings() {
  const { s, me, push, tab } = usePhone();
  const [t, setT] = useState<'진행 중' | '지난 예약'>('진행 중');
  const list = myBookings(s, me!.id).filter((b) => (t === '진행 중') === isActiveBooking(b));
  const open = (id: string, status: string) => push(status === 'requested' ? 'P5' : status === 'disputed' ? 'X4' : 'P6', { bookingId: id });
  return (
    <>
      <Header title="내 예약" />
      <div className="body">
        <Seg label="예약 구분" options={['진행 중', '지난 예약'] as const} value={t} onChange={setT} />
        {list.length === 0 && <Empty text="예약이 없어요" action={<Button kind="outline" small style={{ width: 'auto' }} onClick={() => tab('P2')}>카풀 찾기</Button>} />}
        {list.map((b) => {
          const ride = s.rides[b.rideId];
          const [label, tone] = bookingBadge(s, b);
          return (
            <Card key={b.id} onClick={() => open(b.id, b.status)}>
              <div className="between">
                <Chip tone={tone === 'blue' && b.status === 'confirmed' ? 'green' : tone === 'yellow' ? 'blue' : tone}>{label}</Chip>
                <span className="small muted">{when(ride.departAt, s.now)}</span>
              </div>
              <p className="title" style={{ marginTop: 4 }}>학교 → {b.dropoff}</p>
              <div className="between">
                <span className="small muted">{s.users[ride.driverId].nickname} · 구독 이용</span>
                {b.status === 'requested' ? <span className="small muted">운전자 확인 중</span> : <span className="muted"><Icon name="chevron" size={20} /></span>}
              </div>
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
  const [t, setT] = useState<'구독 결제 내역' | '과거 이용 기록'>('구독 결제 내역');
  const [detail, setDetail] = useState<string | null>(null);
  const pays = s.subPayments.filter((p) => p.userId === me!.id).reverse();
  const rides = myBookings(s, me!.id).filter((b) => !isActiveBooking(b));
  const pay = pays.find((p) => p.id === detail);
  return (
    <>
      <Header title="이용 내역" />
      <div className="body">
        <Seg label="내역 구분" options={['구독 결제 내역', '과거 이용 기록'] as const} value={t} onChange={setT} />
        {t === '구독 결제 내역' &&
          (pays.length === 0 ? <Empty text="결제 내역이 없어요" /> : pays.map((p) => (
            <Card key={p.id} onClick={() => setDetail(p.id)}>
              <div className="between">
                <div>
                  <p className="title">{mdw(p.at).split(' (')[0]}</p>
                  <p className="small muted">탑승자 구독 {SUB_DAYS}일</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p className="title">{won(p.amount)}</p>
                  <Chip tone="green">결제 완료</Chip>
                </div>
              </div>
            </Card>
          )))}
        {t === '과거 이용 기록' &&
          (rides.length === 0 ? <Empty text="지난 이용 기록이 없어요" /> : rides.map((b) => {
            const [label, tone] = bookingBadge(s, b);
            return (
              <Card key={b.id}>
                <div className="between">
                  <div>
                    <p className="title">{mdw(s.rides[b.rideId].departAt).split(' (')[0]}</p>
                    <p className="small muted">학교 → {b.dropoff} · {s.users[s.rides[b.rideId].driverId].nickname}</p>
                  </div>
                  <Chip tone={tone}>{label}</Chip>
                </div>
              </Card>
            );
          }))}
      </div>
      {pay && (
        <Sheet title="결제 상세" onClose={() => setDetail(null)}>
          <div>
            {[['결제 일시', `${mdw(pay.at).split(' (')[0]} ${hhmm(pay.at)}`], ['금액', won(pay.amount)], ['결제 수단', '····1234 (가상)'], ['상태', '결제 완료']].map(([k, v]) => (
              <div key={k} className="info-row"><span>{k}</span><span>{v}</span></div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

// ---------- P9 도착 확인 (+ X5 24시간 자동 확인) ----------
const REASONS = ['목적지 미도착', '탑승 불일치', '기타'] as const;
export function ArrivalConfirm() {
  const { s, screen, act, replace } = usePhone();
  const { b, ride } = useBooking(screen.p!.bookingId);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState<DisputeReason | null>(null);
  const pending = b.status === 'boarded' && ride.status === 'arrived';
  if (b.autoConfirmed) {
    return (
      <>
        <Result icon="check" tone="blue" title={<>도착이 자동으로<br />확인됐어요</>} desc={<>24시간 동안 응답이 없어<br />운행 완료로 처리했어요.<br />운전자 실적에 반영됐어요.</>} />
        <BottomBar><Button disabled={b.riderRated} onClick={() => replace('P10', { bookingId: b.id, by: 'rider' })}>평가하기</Button></BottomBar>
      </>
    );
  }
  if (!pending) {
    return (
      <>
        <Header title="도착 확인" />
        <div className="body">
          <Chip tone={bookingBadge(s, b)[1]}>{bookingBadge(s, b)[0]}</Chip>
          <p className="hero">{b.status === 'boarded' ? '아직 도착 전이에요' : '처리가 끝난 운행이에요'}</p>
        </div>
      </>
    );
  }
  const left = Math.max(0, (ride.arrivedAt ?? s.now) + AUTO_CONFIRM_MS - s.now);
  const hms = [left / 3_600_000, (left / 60_000) % 60, (left / 1000) % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
  return (
    <>
      <Header title="도착 확인" />
      <div className="body">
        <p className="hero">목적지에<br />도착했어요</p>
        <p className="lead">운전자 {s.users[ride.driverId].nickname}이 도착을 알렸어요</p>
        <InfoRows rows={[['경로', `학교 → ${b.dropoff}`], ['하차역', b.dropoff], ['운전자', s.users[ride.driverId].nickname]]} />
        <div className="notice">24시간 안에 응답이 없으면 자동으로 확인돼 운행 완료로 처리돼요.<br /><b>남은 시간 {hms}</b></div>
      </div>
      <BottomBar>
        <Button onClick={() => { act({ type: 'confirmArrival', bookingId: b.id }); replace('P10', { bookingId: b.id, by: 'rider' }); }}>도착 확인</Button>
        <Button kind="danger" onClick={() => setDisputing(true)}>이의 제기</Button>
      </BottomBar>
      {disputing && (
        <Sheet title="이의 제기" onClose={() => setDisputing(false)}>
          <Pills label="사유" options={REASONS} value={reason} onChange={setReason} />
          <p className="small muted">접수하면 관리자가 결정할 때까지 운전자 실적이 보류돼요.</p>
          <Button kind="danger" disabled={!reason} onClick={() => { act({ type: 'dispute', bookingId: b.id, reason: reason! }); replace('X4', { bookingId: b.id }); }}>접수</Button>
        </Sheet>
      )}
    </>
  );
}

