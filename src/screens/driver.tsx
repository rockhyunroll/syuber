import { useState } from 'react';
import { DAY, ITEMS, MIN, N, REWARD } from '../domain/config';
import { balance, canPostAt, checkCode } from '../domain/reduce';
import { activeStops, bookingsOf, seatsLeft, stopsFor } from '../domain/routes';
import { STATIONS, type Station } from '../domain/types';
import { hhmm, pts, rideBadge, when, ymd } from '../format';
import { usePhone } from '../phone';
import { liveNow } from '../store';
import { Button, Card, Chip, Choice, Empty, Footer, Header, Icon, Row, RouteLine, Sheet } from '../ui';
import { latestRideOf, ridesOf } from './hooks';

// ---------- D1 차량 · 자격 등록 상태 ----------
export function VehicleStatus() {
  const { s, me, tab } = usePhone();
  const v = s.vehicles[me!.id];
  return (
    <>
      <Header title="차량 · 자격 등록" />
      <div className="body">
        <div className="steps">
          <span className="on">등록 요청</span>
          <span className={v ? 'on' : ''}>관리자 검토</span>
          <span className={v ? 'on' : ''}>결과</span>
        </div>
        {v ? (
          <>
            <Chip tone="green">승인</Chip>
            <Card>
              <Row k="차량 번호" v={v.plate} />
              <Row k="차종 · 색상" v={`${v.model} · ${v.color}`} />
              <Row k="제공 좌석" v={`${v.seats}석 (운전석 · 뒷좌석 가운데 제외)`} />
              <Row k="면허 · 보험" v="확인 완료" />
            </Card>
          </>
        ) : (
          <>
            <Chip tone="red">미등록</Chip>
            <p className="muted">등록증 촬영 · 자동 입력과 관리자 승인을 거쳐야 운행을 등록할 수 있어요.</p>
          </>
        )}
        <p className="small muted"><span className="demo-tag">시연 범위</span> 차량 등록(OCR)과 관리자 검토는 시드 데이터로 대체했어요.</p>
      </div>
      {v && <Footer><Button onClick={() => tab('D2')}>운행 등록하러 가기</Button></Footer>}
    </>
  );
}

// ---------- D2 운행 등록 (+ D3 경로 자동 설정 미리보기) ----------
const pad = (n: number) => String(n).padStart(2, '0');
export function PostRide() {
  const { s, me, act, push } = usePhone();
  const v = s.vehicles[me!.id];
  const soon = new Date(Math.ceil((s.now + 30 * MIN) / (10 * MIN)) * 10 * MIN);
  const [day, setDay] = useState<'오늘' | '내일'>('오늘');
  const [time, setTime] = useState(`${pad(soon.getHours())}:${pad(soon.getMinutes())}`);
  const [terminal, setTerminal] = useState<Station | null>(null);
  const [seats, setSeats] = useState(v?.seats ?? 1);
  const [err, setErr] = useState('');
  if (!v) return <><Header title="운행 등록" /><Empty text="차량 · 자격 승인 후 등록할 수 있어요" action={<Button kind="secondary" onClick={() => push('D1')}>등록 상태 보기</Button>} /></>;
  const [h, m] = time.split(':').map(Number);
  const departAt = new Date(s.now + (day === '내일' ? DAY : 0)).setHours(h || 0, m || 0, 0, 0);
  const post = () => {
    if (!canPostAt({ ...s, now: liveNow(s) }, departAt)) return setErr('지난 시각은 고를 수 없어요');
    act({ type: 'postRide', driverId: me!.id, departAt, terminal: terminal!, seatsOpen: seats });
    push('D4');
  };
  return (
    <>
      <Header title="운행 등록" />
      <div className="body">
        <p className="section-title">날짜 · 출발 시각</p>
        <div className="between">
          <Choice label="날짜" options={['오늘', '내일'] as const} value={day} onChange={setDay} />
          <input type="time" value={time} onChange={(e) => { setTime(e.target.value); setErr(''); }} aria-label="출발 시각" className="field" style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)', font: 'inherit' }} />
        </div>
        <p className="section-title">종착역</p>
        <Choice label="종착역" options={STATIONS} value={terminal} onChange={setTerminal} />
        {terminal && (
          <Card>
            <p className="small muted">경로 자동 설정</p>
            <RouteLine stops={stopsFor(terminal)} terminal={terminal} start={`${day} ${time} 출발`} />
            <p className="small muted">내리는 탑승자가 없는 중간역은 운행 때 정차하지 않아요.</p>
          </Card>
        )}
        <p className="section-title">공개 좌석</p>
        <div className="between">
          <span className="muted small">실제 태울 수 있는 좌석만 공개해요</span>
          <div className="choice" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
            <button aria-label="좌석 줄이기" onClick={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}>−</button>
            <b style={{ padding: '8px 6px' }}>{seats}석</b>
            <button aria-label="좌석 늘리기" onClick={() => setSeats(Math.min(v.seats, seats + 1))} disabled={seats >= v.seats}>＋</button>
          </div>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <Footer><Button disabled={!terminal} onClick={post}>운행 게시</Button></Footer>
    </>
  );
}

// ---------- D4 게시 완료 ----------
export function Posted() {
  const { s, me, act, push, tab } = usePhone();
  const r = latestRideOf(s, me!.id);
  const [ask, setAsk] = useState(false);
  if (!r) return <Empty text="등록한 운행이 없어요" />;
  const bs = bookingsOf(s, r.id);
  const confirmed = bs.filter((b) => ['confirmed', 'boarded'].includes(b.status)).length;
  return (
    <>
      <Header title="게시 완료" />
      <div className="body">
        <Chip tone={rideBadge(s, r)[1]}>{rideBadge(s, r)[0]}</Chip>
        <p className="hero"><Icon name="check" size={26} /> 운행을 게시했어요</p>
        <Card>
          <Row k="출발" v={when(r.departAt, s.now)} />
          <Row k="경로" v={`학교 → ${r.stops.join(' → ')}`} />
          <Row k="공개 좌석" v={`${r.seatsOpen}석`} />
        </Card>
        <Card onClick={() => push('D5', { rideId: r.id })}>
          <Row k="수락 대기" v={`${bs.filter((b) => b.status === 'requested').length}건`} />
          <Row k="확정 · 잔여" v={`${confirmed}명 · ${seatsLeft(s, r)}석`} />
        </Card>
      </div>
      <Footer>
        <Button onClick={() => push('D5', { rideId: r.id })}>신청 관리</Button>
        {r.status === 'open' && <Button kind="ghost" onClick={() => setAsk(true)}>운행 취소</Button>}
      </Footer>
      {ask && (
        <Sheet title="운행을 취소할까요?" onClose={() => setAsk(false)}>
          <p className="muted">{confirmed ? `확정 탑승자 ${confirmed}명에게 취소 알림이 가요.` : '아직 확정 탑승자가 없어요.'}</p>
          <Button kind="danger" onClick={() => { act({ type: 'cancelRide', rideId: r.id }); setAsk(false); tab('C5'); }}>운행 취소</Button>
          <Button kind="ghost" onClick={() => setAsk(false)}>돌아가기</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- D5 신청 관리 ----------
export function Requests() {
  const { s, me, screen, act, push } = usePhone();
  const open = ridesOf(s, me!.id, ['open']);
  const [sel, setSel] = useState(screen.p?.rideId ?? open[0]?.id);
  const r = s.rides[sel ?? ''];
  if (!r) return <><Header title="신청 관리" /><Empty text="모집 중인 운행이 없어요" /></>;
  const bs = bookingsOf(s, r.id);
  const left = seatsLeft(s, r);
  const reqs = bs.filter((b) => b.status === 'requested');
  const conf = bs.filter((b) => ['confirmed', 'boarded'].includes(b.status));
  return (
    <>
      <Header title="신청 관리" />
      <div className="body">
        {open.length > 1 && (
          <div className="choice">
            {open.map((x) => (
              <button key={x.id} className={x.id === r.id ? 'on' : ''} onClick={() => setSel(x.id)}>
                {hhmm(x.departAt)} {x.terminal}
              </button>
            ))}
          </div>
        )}
        <Card>
          <p className="title">{when(r.departAt, s.now)} · 학교 → {r.terminal}</p>
          <p className="small muted">잔여 {left}석 / {r.seatsOpen}석</p>
        </Card>
        <p className="section-title">새 신청 {reqs.length}건</p>
        {reqs.length === 0 && <p className="small muted">대기 중인 신청이 없어요</p>}
        {reqs.map((b) => {
          const u = s.users[b.riderId];
          return (
            <Card key={b.id}>
              <div className="between"><b>{u.nickname}</b><span className="small muted">👍 {u.up} 👎 {u.down} · 노쇼 {u.noShowCount}</span></div>
              <p className="small">{b.pickup} → {b.dropoff}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button kind="secondary" onClick={() => act({ type: 'rejectBooking', bookingId: b.id })}>거절</Button>
                <Button disabled={left <= 0} onClick={() => act({ type: 'acceptBooking', bookingId: b.id })}>{left <= 0 ? '좌석 없음' : '수락'}</Button>
              </div>
            </Card>
          );
        })}
        <p className="section-title">확정 탑승자 {conf.length}명</p>
        {conf.map((b) => (
          <Card key={b.id}>
            <div className="between"><b>{s.users[b.riderId].nickname}</b>{b.status === 'boarded' && <Chip tone="green">탑승</Chip>}</div>
            <p className="small muted">만남 {b.pickup} · 하차 {b.dropoff}</p>
          </Card>
        ))}
      </div>
      {conf.length > 0 && <Footer><Button onClick={() => push('D6', { rideId: r.id })}>출발 전 코드 인증</Button></Footer>}
    </>
  );
}

// ---------- D6 출발 전 코드 인증 ----------
export function CodeCheck() {
  const { s, screen, act, replace } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ask, setAsk] = useState(false);
  const list = bookingsOf(s, r.id).filter((b) => ['confirmed', 'boarded'].includes(b.status));
  const boarded = list.filter((b) => b.status === 'boarded').length;
  const missing = list.length - boarded;
  if (r.status !== 'open') return <><Header title="출발 전 코드 인증" /><Empty text="이미 출발한 운행이에요" action={<Button onClick={() => replace('D7', { rideId: r.id })}>운행 화면</Button>} /></>;
  const verify = () => {
    const c = checkCode(s, r.id, code);
    if (c === 'mismatch') return setMsg({ ok: false, text: '코드가 일치하지 않아요' });
    if (c === 'already') return setMsg({ ok: false, text: '이미 탑승 확인된 코드예요' });
    const who = list.find((b) => b.code === code)!;
    act({ type: 'verifyCode', rideId: r.id, code });
    setMsg({ ok: true, text: `${s.users[who.riderId].nickname}님 탑승 확인` });
    setCode('');
  };
  const start = () => {
    act({ type: 'startRide', rideId: r.id });
    replace('D7', { rideId: r.id });
  };
  return (
    <>
      <Header title="출발 전 코드 인증" />
      <div className="body">
        <p className="muted">탑승자가 보여 주는 4자리 코드를 입력하세요</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="code"
            style={{ flex: 1, fontSize: 28, letterSpacing: 10, border: '1px solid var(--line)', borderRadius: 14, background: '#fff', padding: 8 }}
            inputMode="numeric" maxLength={4} value={code} aria-label="탑승 코드"
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setMsg(null); }}
            onKeyDown={(e) => e.key === 'Enter' && code.length === 4 && verify()}
          />
          <Button style={{ width: 90 }} disabled={code.length !== 4} onClick={verify}>확인</Button>
        </div>
        {msg && <p className={msg.ok ? 'small' : 'err'} role="status" style={msg.ok ? { color: 'var(--green)' } : {}}>{msg.text}</p>}
        <p className="section-title">탑승자 {boarded}/{list.length}</p>
        {list.map((b) => (
          <Card key={b.id}>
            <div className="between">
              <b>{s.users[b.riderId].nickname}</b>
              <Chip tone={b.status === 'boarded' ? 'green' : 'gray'}>{b.status === 'boarded' ? '탑승 확인' : '대기'}</Chip>
            </div>
            <p className="small muted">하차 {b.dropoff} · 만남 {b.pickup}</p>
          </Card>
        ))}
      </div>
      <Footer>
        <Button disabled={boarded === 0} onClick={() => (missing ? setAsk(true) : start())}>운행 시작</Button>
      </Footer>
      {ask && (
        <Sheet title="미탑승자가 있어요" onClose={() => setAsk(false)}>
          <p className="muted">{missing}명은 탑승이 확인되지 않아 노쇼로 기록돼요. 출발할까요?</p>
          <Button onClick={start}>출발</Button>
          <Button kind="ghost" onClick={() => setAsk(false)}>기다리기</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- D7 운행 중 · 도착 ----------
export function Driving() {
  const { s, screen, act, push } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const stops = activeStops(s, r);
  const skipped = r.stops.filter((x) => !stops.includes(x));
  const middle = stops.filter((x) => x !== r.terminal);
  const nextStop = middle.find((x) => !r.stopsDone.includes(x));
  const onboard = bookingsOf(s, r.id).filter((b) => ['boarded', 'arrival_confirmed', 'disputed', 'resolved'].includes(b.status));
  const confirmed = onboard.filter((b) => b.status !== 'boarded').length;
  const [label, tone] = rideBadge(s, r);
  return (
    <>
      <Header title="운행" />
      <div className="body">
        <div className="between"><Chip tone={tone}>{label}</Chip><span className="small muted">{when(r.departAt, s.now)} 출발</span></div>
        <RouteLine stops={r.stops} terminal={r.terminal} start="출발" skipped={skipped} done={r.status === 'in_progress' ? r.stopsDone : r.stops} />
        {r.status === 'in_progress' && nextStop && (
          <Button kind="secondary" onClick={() => act({ type: 'markStop', rideId: r.id, station: nextStop })}>{nextStop} 정차 완료</Button>
        )}
        {r.status !== 'in_progress' && (
          <Card>
            <p className="section-title" style={{ marginTop: 0 }}>탑승자 도착 확인 {confirmed}/{onboard.length}</p>
            {onboard.map((b) => (
              <div key={b.id} className="between">
                <span>{s.users[b.riderId].nickname} · {b.dropoff}</span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <Chip tone={b.status === 'boarded' ? 'yellow' : b.status === 'disputed' ? 'red' : 'green'}>
                    {b.status === 'boarded' ? '확인 대기' : b.status === 'disputed' ? '이의제기' : b.autoConfirmed ? '자동 확인' : '확인'}
                  </Chip>
                  {r.status === 'completed' && !b.driverRated && b.status !== 'boarded' && (
                    <button className="btn ghost" style={{ width: 'auto', padding: 4 }} onClick={() => push('P10', { bookingId: b.id, by: 'driver' })}>평가</button>
                  )}
                </span>
              </div>
            ))}
          </Card>
        )}
        {r.status === 'arrived' && <div className="notice">탑승자 전원이 확인하면 완료 실적에 반영돼요. 24시간 무응답이면 자동 확인돼요.</div>}
        {r.status === 'held' && <div className="notice warn">이의제기가 접수되어 관리자 결정 전까지 실적이 보류돼요.</div>}
        {r.status === 'void' && <div className="notice warn">관리자 결정으로 이 운행은 실적에 반영되지 않았어요.</div>}
      </div>
      <Footer>
        {r.status === 'in_progress' && <Button disabled={!!nextStop} onClick={() => act({ type: 'arriveRide', rideId: r.id })}>{nextStop ? `${nextStop} 정차 후 도착 가능` : `${r.terminal} 도착`}</Button>}
        {r.status === 'completed' && <Button onClick={() => push('D8')}>실적 · 포인트 보기</Button>}
      </Footer>
    </>
  );
}

// ---------- D8 실적 · 포인트 ----------
export function Points() {
  const { s, me, push } = usePhone();
  const n = s.completedRides[me!.id] ?? 0;
  const k = n > 0 && n % N === 0 ? N : n % N;
  const bal = balance(s, me!.id);
  const entries = s.points.filter((p) => p.driverId === me!.id).reverse();
  const fresh = entries.find((p) => p.kind === 'earn' && s.now - p.at < 10 * MIN && p.key.startsWith('milestone'));
  const rides = ridesOf(s, me!.id, ['completed', 'held', 'void']);
  return (
    <>
      <Header title="실적 · 포인트" />
      <div className="body">
        {fresh && (
          <Card className="celebrate">
            <p className="small muted">🎉 기준 달성</p>
            <p className="hero" style={{ padding: 0 }}>+{pts(fresh.amount)} 지급</p>
            <p className="small muted">{fresh.memo}</p>
          </Card>
        )}
        <Card>
          <div className="between"><span className="muted">완료 운행 실적</span><b className="title">{k}/{N}</b></div>
          <div className="progress"><i style={{ width: `${(k / N) * 100}%` }} /></div>
          <p className="small muted">누적 {n}회 · {N}회마다 {pts(REWARD)} 지급</p>
        </Card>
        <Card>
          <div className="between"><span className="muted">보유 포인트</span><span className="hero" style={{ padding: 0 }}>{pts(bal)}</span></div>
          <Button onClick={() => push('D9')}><Icon name="gift" size={18} /> 기프티콘 교환</Button>
          <Button kind="ghost" onClick={() => push('D10')}>내 기프티콘 {s.redemptions.filter((r) => r.driverId === me!.id).length}개</Button>
        </Card>
        <p className="section-title">적립 · 사용 내역</p>
        {entries.length === 0 && <p className="small muted">아직 내역이 없어요</p>}
        {entries.map((p) => (
          <div key={p.id} className="row">
            <span>{p.memo}<br /><span className="small muted">{ymd(p.at)}</span></span>
            <b style={{ color: p.kind === 'earn' ? 'var(--primary)' : 'var(--text)' }}>{p.kind === 'earn' ? '+' : '−'}{pts(p.amount)}</b>
          </div>
        ))}
        <p className="section-title">최근 운행</p>
        {rides.length === 0 && <p className="small muted">완료한 운행이 없어요</p>}
        {rides.map((r) => (
          <Card key={r.id} onClick={() => push('D7', { rideId: r.id })}>
            <div className="between"><span>{when(r.departAt, s.now)} · 학교 → {r.terminal}</span><Chip tone={rideBadge(s, r)[1]}>{rideBadge(s, r)[0]}</Chip></div>
          </Card>
        ))}
      </div>
    </>
  );
}

// ---------- D9 기프티콘 교환 ----------
export function Redeem() {
  const { s, me, act, replace } = usePhone();
  const bal = balance(s, me!.id);
  const [pick, setPick] = useState<{ itemId: string; requestId: string } | null>(null);
  const item = ITEMS.find((i) => i.id === pick?.itemId);
  return (
    <>
      <Header title="기프티콘 교환" />
      <div className="body">
        <Card><div className="between"><span className="muted">보유 포인트</span><b className="title">{pts(bal)}</b></div></Card>
        {ITEMS.map((i) => (
          <Card key={i.id}>
            <div className="between">
              <div><p className="title">{i.name}</p><p className="small muted">{pts(i.points)}</p></div>
              <Button style={{ width: 110 }} disabled={bal < i.points} onClick={() => setPick({ itemId: i.id, requestId: `${me!.id}-${Date.now()}` })}>
                {bal < i.points ? `${pts(i.points - bal)} 부족` : '교환'}
              </Button>
            </div>
          </Card>
        ))}
        <p className="small muted"><span className="demo-tag">시연용</span> 실제 기프티콘은 발급되지 않아요.</p>
      </div>
      {pick && item && (
        <Sheet title="교환할까요?" onClose={() => setPick(null)}>
          <Row k="상품" v={item.name} />
          <Row k="차감" v={`−${pts(item.points)}`} />
          <Row k="교환 후" v={pts(bal - item.points)} />
          <Button onClick={() => { act({ type: 'redeem', driverId: me!.id, ...pick }); replace('D10'); }}>교환하기</Button>
          <Button kind="ghost" onClick={() => setPick(null)}>취소</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- D10 내 기프티콘 ----------
export function Vouchers() {
  const { s, me, tab } = usePhone();
  const list = s.redemptions.filter((r) => r.driverId === me!.id).reverse();
  return (
    <>
      <Header title="내 기프티콘" />
      <div className="body">
        <div className="notice warn"><span className="demo-tag">시연용</span> 아래 코드는 가상 코드이며 실제로 사용할 수 없어요.</div>
        {list.length === 0 && <Empty text="교환한 기프티콘이 없어요" />}
        {list.map((r) => (
          <Card key={r.id} className="voucher">
            <div className="between"><p className="title">{r.name}</p><Chip tone="blue">{pts(r.points)}</Chip></div>
            <p className="code" style={{ fontSize: 22, letterSpacing: 3 }}>{r.voucherCode}</p>
            <p className="small muted">{ymd(r.at)} 교환</p>
          </Card>
        ))}
      </div>
      <Footer><Button kind="secondary" onClick={() => tab('D8')}>포인트로 돌아가기</Button></Footer>
    </>
  );
}
