// 운전자 화면 — 스토리보드 14~17쪽. D9 교환은 17쪽 '출금 신청' 배치를 그대로 쓴다
import { useState } from 'react';
import { ITEMS, MIN, N, PICKUPS, REG_SAMPLE, REWARD } from '../domain/config';
import { balance, canPostAt, checkCode } from '../domain/reduce';
import { activeStops, bookingsOf, seatsLeft, stopsFor } from '../domain/routes';
import { STATIONS, type Station } from '../domain/types';
import { dayLabel, hhmm, snapTime, mdw, pts, when, ymd } from '../format';
import { usePhone } from '../phone';
import { liveNow } from '../store';
import { BottomBar, Button, Card, Chip, CodeInput, Empty, Header, Icon, InfoRows, Person, PickerBox, Pills, Seg, SelectBox, Sheet, Timeline, type TimelineItem } from '../ui';
import { latestRideOf, ridesOf } from './hooks';

const md = (t: number) => mdw(t).split(' (')[0];
const localDate = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- D0 차량·자격 등록 · D1 등록 상태 (14쪽) ----------

function SeatsCard({ seats }: { seats?: number }) {
  return (
    <Card>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
        <div className="seats" aria-hidden="true">
          <span className="driver">운전석</span><span>✓</span>
          <span>✓</span><span className="no">✕</span><span>✓</span>
        </div>
        <div>
          <p className="small muted">제공 좌석 수</p>
          <p style={{ display: 'flex', alignItems: 'center', gap: 8 }}><b style={{ fontSize: 32 }}>{seats ? `${seats}석` : '—'}</b> <Chip tone="blue">자동 설정</Chip></p>
          <p className="small muted">가운데 뒷좌석 제외<br />대형 SUV(7인승)는 5석</p>
        </div>
      </div>
    </Card>
  );
}

const Attach = ({ on, label, icon, onClick }: { on: boolean; label: string; icon: string; onClick: () => void }) => (
  <button type="button" className={`attach ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>
    <Icon name={on ? 'check' : icon} size={26} />{label}{on && <small>첨부 완료</small>}
  </button>
);

/** 시연: [촬영]·[첨부]는 눌러서 가상으로 인식·첨부한다. 인식 결과는 항상 시안의 샘플 차량 */
export function VehicleRegister() {
  const { me, act, replace } = usePhone();
  const [scanned, setScanned] = useState(false);
  const [license, setLicense] = useState(false);
  const [insurance, setInsurance] = useState(false);
  const docs = license && insurance;
  const auto = (v: string) => (scanned ? <><b>{v}</b> <Chip tone="blue">자동</Chip></> : <span className="muted">—</span>);
  return (
    <>
      <Header title="차량·자격 등록" />
      <div className="body">
        <div className="seg-steps">
          <div><i className="on" /><span className="now">1 차량 정보</span></div>
          <div><i className={docs ? 'on' : ''} /><span>2 면허·보험</span></div>
          <div><i /><span>3 관리자 검토</span></div>
        </div>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="doc-thumb" aria-hidden="true"><i /><i /><i /></span>
            <div style={{ flex: 1 }}>
              <p className="title" style={{ fontSize: 17, whiteSpace: 'nowrap' }}>{scanned ? '자동차등록증 인식 완료' : '등록증을 촬영해 주세요'}</p>
              <p className="small muted">{scanned ? '등록증에서 정보를 읽었어요' : '차량 정보를 자동으로 읽어요'}</p>
            </div>
            <Button kind="link" style={{ width: 'auto', flex: 'none' }} onClick={() => setScanned(true)}>{scanned ? '다시 촬영' : '촬영'}</Button>
          </div>
        </Card>
        <div className="card tight">
          <div className="info-row"><span>차량번호</span><span>{auto(REG_SAMPLE.plate)}</span></div>
          <div className="info-row"><span>차종</span><span>{auto(`${REG_SAMPLE.model} · 5인승`)}</span></div>
          <div className="info-row"><span>색상</span><span>{auto(REG_SAMPLE.color)}</span></div>
          <p className="small muted lock-note"><Icon name="lock" size={16} /> 등록증 정보라 직접 수정할 수 없어요</p>
        </div>
        <SeatsCard seats={scanned ? REG_SAMPLE.seats : undefined} />
        <div className="row-2">
          <Attach on={license} label="면허증 사진" icon="camera" onClick={() => setLicense(true)} />
          <Attach on={insurance} label="보험 증빙" icon="doc" onClick={() => setInsurance(true)} />
        </div>
      </div>
      <BottomBar note={<><span className="demo-tag">시연 범위</span>촬영·첨부는 눌러서 가상으로 처리해요</>}>
        <Button disabled={!(scanned && docs)} onClick={() => { act({ type: 'requestRegistration', userId: me!.id }); replace('D1'); }}>등록 요청</Button>
      </BottomBar>
    </>
  );
}

export function VehicleStatus() {
  const { s, me, push, tab } = usePhone();
  const v = s.vehicles[me!.id];
  const reg = s.registrations[me!.id];
  const status = (reg?.status ?? (v ? 'approved' : 'none')) as 'none' | 'pending' | 'approved' | 'rejected';
  const [chip, head] = {
    none: ['미등록', '아직 등록하지 않았어요'],
    pending: ['검토 중', '관리자가 검토하고 있어요'],
    approved: ['승인', '등록이 승인됐어요'],
    rejected: ['반려', '등록이 반려됐어요'],
  }[status];
  const tone = { none: 'gray', pending: 'yellow', approved: 'green', rejected: 'red' }[status] as 'gray' | 'yellow' | 'green' | 'red';
  const on = (at: number | undefined, rest: string) => (at ? `${md(at)} · ${rest}` : rest);
  return (
    <>
      <Header title="등록 상태" />
      <div className="body">
        <Card>
          <Chip tone={tone}>{chip}</Chip>
          <p className="title" style={{ fontSize: 22, marginTop: 4 }}>{head}</p>
        </Card>
        {status === 'rejected' && <div className="notice red">{reg.reason}</div>}
        {status === 'none' && <div className="notice">등록증 촬영 · 면허 · 보험 확인과 관리자 검토를 거쳐야 운행을 등록할 수 있어요.</div>}
        {status === 'approved' && v && (
          <>
            <InfoRows rows={[['차량번호', v.plate], ['차종', v.model], ['색상', v.color]]} />
            <SeatsCard seats={v.seats} />
          </>
        )}
        <p className="label">진행 상황</p>
        <Timeline
          items={[
            { t: '등록 요청', s: on(reg?.requestedAt, '등록증 · 면허 · 보험'), state: status === 'none' ? 'now' : 'done' },
            { t: '관리자 검토', s: on(reg?.reviewedAt, '면허증 실명 · 차량 정보 확인'), state: status === 'pending' ? 'now' : status === 'none' ? undefined : 'done' },
            {
              t: status === 'approved' ? '결과: 승인' : status === 'rejected' ? '결과: 반려' : '결과',
              s: status === 'approved' ? '운행을 등록할 수 있어요' : status === 'rejected' ? '사유를 확인하고 다시 등록해 주세요' : '검토 후 알려드려요',
              state: status === 'approved' ? 'done' : status === 'rejected' ? 'fail' : undefined,
            },
          ]}
        />
      </div>
      <BottomBar note={status === 'pending' ? <><span className="demo-tag">시연 범위</span>관리자 검토는 시연 패널의 버튼으로 대신해요</> : status === 'rejected' ? '승인되면 이 자리에 [운행 등록하러 가기]가 나와요' : undefined}>
        {status === 'approved' ? <Button onClick={() => tab('D2')}>운행 등록하러 가기</Button>
          : status === 'pending' ? <Button disabled>검토 중이에요</Button>
          : <Button onClick={() => push('D0')}>{status === 'rejected' ? '다시 등록' : '차량 등록하기'}</Button>}
      </BottomBar>
    </>
  );
}

// ---------- D2 운행 등록 + 경로 자동 설정 시트 (15쪽) ----------
function RouteSheet({ terminal, onClose }: { terminal: Station; onClose: () => void }) {
  const stops = stopsFor(terminal);
  return (
    <Sheet title="경로가 자동으로 정해졌어요" onClose={onClose}>
      <Timeline
        items={[
          { t: '학교', small: '출발', state: 'done' },
          ...stops.map<TimelineItem>((st) => ({ t: <>{st} {st !== terminal ? <Chip tone="blue">자동 포함</Chip> : <small>종착역</small>}</>, state: st === terminal ? 'now' : undefined })),
        ]}
      />
      <div className="notice" style={{ fontSize: 14 }}><b>노선 규칙</b> 별내를 뺀 모든 노선은 화랑대 → 태릉입구를 지나요. 태릉입구에서 좌회전 먹골 · 우회전 공릉 · 직진 석계. 별내는 반대 방향 단독 노선이에요.</div>
      <p className="small muted">내리는 탑승자가 없는 중간역은 정차하지 않아요</p>
      <Button onClick={onClose}>확인</Button>
    </Sheet>
  );
}

export function PostRide() {
  const { s, me, act, push } = usePhone();
  const v = s.vehicles[me!.id];
  const soon = new Date(Math.ceil((s.now + 30 * MIN) / (10 * MIN)) * 10 * MIN);
  const [date, setDate] = useState(localDate(soon.getTime()));
  const [time, setTime] = useState(hhmm(soon.getTime()));
  const [terminal, setTerminal] = useState<Station | null>(null);
  const [sheet, setSheet] = useState(false);
  const [seats, setSeats] = useState(v?.seats ?? 1);
  const [meetAt, setMeetAt] = useState<string | null>(null);
  const [err, setErr] = useState('');
  if (!v) return <><Header title="운행 등록" /><Empty text="차량 · 자격 승인 후 등록할 수 있어요" action={<Button kind="outline" small style={{ width: 'auto' }} onClick={() => push('D1')}>등록 상태 보기</Button>} /></>;
  const nowMin = hhmm(liveNow(s) + MIN); // 게시 검사는 '지금보다 뒤'이므로 1분 뒤부터
  const [h, m] = time.split(':').map(Number);
  const departAt = new Date(`${date}T00:00:00`).setHours(h || 0, m || 0, 0, 0);
  const post = () => {
    if (!canPostAt({ ...s, now: liveNow(s) }, departAt)) return setErr('지난 시각은 고를 수 없어요');
    act({ type: 'postRide', driverId: me!.id, departAt, terminal: terminal!, seatsOpen: seats, meetAt: meetAt! });
    push('D4');
  };
  return (
    <>
      <Header title="운행 등록" />
      <div className="body">
        <div className="row-2">
          <p className="label">날짜</p>
          <p className="label">출발 시각</p>
        </div>
        <div className="row-2" style={{ marginTop: -6 }}>
          <PickerBox type="date" label="날짜" value={date} display={mdw(new Date(`${date}T00:00:00`).getTime())} min={nowMin}
            onChange={(x) => { setDate(x); if (x === localDate(s.now) && time < nowMin) setTime(snapTime(nowMin)); setErr(''); }} />
          <PickerBox type="time" label="출발 시각" value={time} display={time} min={date === localDate(s.now) ? nowMin : undefined}
            onChange={(x) => { setTime(x); setErr(''); }} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <p className="label">종착역</p>
        <Pills label="종착역" options={STATIONS} value={terminal} onChange={(t) => { setTerminal(t); setSheet(true); }} />
        <p className="label">공개 좌석 수</p>
        <div className="box stepper">
          <button aria-label="좌석 줄이기" onClick={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1}>−</button>
          <b>{seats}석</b>
          <button aria-label="좌석 늘리기" onClick={() => setSeats(Math.min(v.seats, seats + 1))} disabled={seats >= v.seats}>+</button>
        </div>
        <p className="help">1석 ~ {v.seats}석(등록 좌석) · 짐 등으로 못 쓰는 좌석은 빼고 공개해요</p>
        <p className="label">승차 장소</p>
        <SelectBox label="승차 장소" placeholder="차를 세운 곳을 골라요" options={PICKUPS} value={meetAt} onChange={setMeetAt} />
        <p className="help">탑승자들이 이 장소로 와요</p>
        {/* 시안의 요금 카드 자리 — 자동 경로 요약 */}
        {terminal && (
          <Card onClick={() => setSheet(true)}>
            <div className="between">
              <div>
                <p className="title">학교 → {terminal}</p>
                <p className="small muted">{stopsFor(terminal).length > 1 ? `${stopsFor(terminal).slice(0, -1).join(' · ')} 자동 경유` : '단일 정차역'} · 종착역에 맞춰 자동으로 정해져요</p>
              </div>
              <span className="muted"><Icon name="chevron" size={20} /></span>
            </div>
          </Card>
        )}
        <Button disabled={!terminal || !meetAt} onClick={post}>운행 게시</Button>
      </div>
      {sheet && terminal && <RouteSheet terminal={terminal} onClose={() => setSheet(false)} />}
    </>
  );
}

// ---------- D4 운행 게시 (15쪽) ----------
export function Posted() {
  const { s, me, act, push, tab } = usePhone();
  const r = latestRideOf(s, me!.id);
  const [ask, setAsk] = useState<'cancel' | 'edit' | null>(null);
  if (!r) return <Empty text="등록한 운행이 없어요" />;
  const bs = bookingsOf(s, r.id);
  const confirmed = bs.filter((b) => ['confirmed', 'boarded'].includes(b.status)).length;
  return (
    <>
      <Header title="운행 게시" />
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '8px 0' }}>
          <span className="avatar" style={{ width: 84, height: 84 }}><Icon name="check" size={40} stroke={2.6} /></span>
          <p className="hero" style={{ fontSize: 24 }}>{r.status === 'canceled' ? '운행을 취소했어요' : '운행을 게시했어요'}</p>
        </div>
        <InfoRows rows={[['일시', `${md(r.departAt)} ${hhmm(r.departAt)}`], ['경로', `학교 → ${r.terminal}`], ['승차 장소', r.meetAt], ['공개 좌석', `${r.seatsOpen}석`]]} />
        <Card onClick={() => push('D5', { rideId: r.id })}>
          <div className="between">
            <div>
              <p className="title">신청 현황</p>
              <p className="small muted">수락 대기 {bs.filter((b) => b.status === 'requested').length}명 · 확정 {confirmed}명 · 잔여 {seatsLeft(s, r)}석</p>
            </div>
            <span className="muted"><Icon name="chevron" size={20} /></span>
          </div>
        </Card>
        {r.status === 'open' && (
          <div className="row-2">
            <Button kind="outline" onClick={() => setAsk('edit')}>운행 수정</Button>
            <Button kind="danger" onClick={() => setAsk('cancel')}>운행 취소</Button>
          </div>
        )}
      </div>
      {ask === 'cancel' && (
        <Sheet title="운행을 취소할까요?" onClose={() => setAsk(null)}>
          <p className="sub">{confirmed ? `확정 탑승자 ${confirmed}명에게 취소 알림이 가요.` : '아직 확정 탑승자가 없어요.'}</p>
          <Button kind="danger" onClick={() => { act({ type: 'cancelRide', rideId: r.id }); setAsk(null); tab('C5'); }}>운행 취소</Button>
          <Button kind="link" onClick={() => setAsk(null)}>돌아가기</Button>
        </Sheet>
      )}
      {ask === 'edit' && (
        <Sheet title="운행 수정" onClose={() => setAsk(null)}>
          <p className="sub"><span className="demo-tag">시연 범위</span>운행 수정은 이번 시연에 포함하지 않았어요. 바꾸려면 취소한 뒤 다시 등록해 주세요.</p>
          <Button onClick={() => setAsk(null)}>확인</Button>
        </Sheet>
      )}
    </>
  );
}

// ---------- D5 신청 관리 (16쪽) ----------
export function Requests() {
  const { s, me, screen, act, push } = usePhone();
  const open = ridesOf(s, me!.id, ['open']).reverse();
  const [sel, setSel] = useState(screen.p?.rideId ?? open[0]?.id);
  const r = s.rides[sel ?? ''];
  if (!r || r.driverId !== me!.id) return <><Header title="신청 관리" /><Empty text="모집 중인 운행이 없어요" /></>;
  const bs = bookingsOf(s, r.id);
  const left = seatsLeft(s, r);
  const reqs = bs.filter((b) => b.status === 'requested');
  const conf = bs.filter((b) => ['confirmed', 'boarded'].includes(b.status));
  const tabLabel = (x: typeof r) => `${dayLabel(x.departAt, s.now) === '오늘' ? '' : `${dayLabel(x.departAt, s.now)} `}${hhmm(x.departAt)} ${x.terminal}`;
  const labels = open.map(tabLabel);
  return (
    <>
      <Header title="신청 관리" />
      <div className="body">
        {open.length > 0 && <Seg label="운행 선택" options={labels} value={tabLabel(r)} onChange={(l) => setSel(open[labels.indexOf(l)].id)} />}
        <p className="label">새 신청 {reqs.length}</p>
        {reqs.length === 0 && <p className="small muted">대기 중인 신청이 없어요</p>}
        {reqs.map((b) => {
          const u = s.users[b.riderId];
          return (
            <Card key={b.id} className="selected">
              <Person name={u.nickname} sub={`긍정 ${u.up} · 부정 ${u.down}${u.noShowCount ? ` · 노쇼 ${u.noShowCount}` : ''}`} />
              <p className="sub" style={{ fontSize: 16, margin: '4px 0 6px' }}>{b.pickup} → {b.dropoff}</p>
              <div className="row-2">
                <Button kind="danger" small onClick={() => act({ type: 'rejectBooking', bookingId: b.id })}>거절</Button>
                <Button small disabled={left <= 0} onClick={() => act({ type: 'acceptBooking', bookingId: b.id })}>{left <= 0 ? '좌석 없음' : '수락'}</Button>
              </div>
            </Card>
          );
        })}
        <p className="label">확정 탑승자 {conf.length}</p>
        {conf.map((b) => {
          const u = s.users[b.riderId];
          return (
            <Card key={b.id}>
              <Person name={u.nickname} sub={`긍정 ${u.up} · 부정 ${u.down}`} extra={null} />
              <div className="between" style={{ marginTop: 4 }}>
                <span className="sub" style={{ fontSize: 16 }}>{b.pickup} → {b.dropoff}</span>
                <Chip tone="green">{b.status === 'boarded' ? '탑승 확인' : '예약 확정'}</Chip>
              </div>
            </Card>
          );
        })}
        <p className="small muted">잔여 {left}석 · 만남 장소는 내가 정한 승차 장소({r.meetAt})예요</p>
        {/* 시안에 없는 버튼 — 수락 뒤 코드 인증으로 바로 이어지게 */}
        {conf.length > 0 && <Button onClick={() => push('D6', { rideId: r.id })}>운행 진행 (탑승 코드 인증)</Button>}
      </div>
    </>
  );
}

// ---------- D6 운행 진행: 출발 전 코드 인증 (16쪽) ----------
export function CodeCheck() {
  const { s, screen, act, replace } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ask, setAsk] = useState<'start' | 'noshow' | null>(null);
  const list = bookingsOf(s, r.id).filter((b) => ['confirmed', 'boarded'].includes(b.status));
  const boarded = list.filter((b) => b.status === 'boarded').length;
  const waiting = list.filter((b) => b.status === 'confirmed');
  if (r.status !== 'open') return <><Header title="운행 진행" /><Empty text="이미 출발한 운행이에요" action={<Button small style={{ width: 'auto' }} onClick={() => replace('D7', { rideId: r.id })}>운행 화면</Button>} /></>;
  const verify = (c: string) => {
    const res = checkCode(s, r.id, c);
    if (res === 'mismatch') setMsg({ ok: false, text: '코드가 일치하지 않아요' });
    else if (res === 'already') setMsg({ ok: false, text: '이미 탑승 확인된 코드예요' });
    else {
      const who = list.find((b) => b.code === c)!;
      act({ type: 'verifyCode', rideId: r.id, code: c });
      setMsg({ ok: true, text: `${s.users[who.riderId].nickname}님 탑승 확인` });
    }
    setCode('');
  };
  const start = () => {
    act({ type: 'startRide', rideId: r.id });
    replace('D7', { rideId: r.id });
  };
  const late = s.now >= r.departAt;
  return (
    <>
      <Header title="운행 진행" />
      <div className="body">
        <p className="small muted" style={{ marginTop: -6 }}>{when(r.departAt, s.now)} · 학교 → {r.terminal}</p>
        <p className="label">탑승자</p>
        {list.length === 0 && <p className="small muted">확정 탑승자가 없어요</p>}
        {list.map((b) => (
          <Card key={b.id}>
            <div className="between">
              <div>
                <p className="title">{s.users[b.riderId].nickname}</p>
                <p className="small muted">{b.dropoff} 하차</p>
              </div>
              <Chip tone={b.status === 'boarded' ? 'green' : 'yellow'}>{b.status === 'boarded' ? '탑승 확인' : '미확인'}</Chip>
            </div>
          </Card>
        ))}
        <p className="label">탑승 코드 입력</p>
        <CodeInput value={code} onChange={(v) => { setCode(v); setMsg(null); }} onDone={verify} />
        {msg ? (
          <p className={msg.ok ? 'tiny center' : 'err center'} role="status" style={msg.ok ? { color: 'var(--green)', fontWeight: 700 } : {}}>{msg.text}</p>
        ) : (
          <p className="tiny muted center">탑승자가 보여주는 4자리 숫자를 입력하세요</p>
        )}
        <Button kind="danger" small disabled={waiting.length === 0} onClick={() => setAsk('noshow')}>노쇼 신고</Button>
      </div>
      <BottomBar>
        <Button disabled={boarded === 0} onClick={() => (waiting.length ? setAsk('start') : start())}>운행 시작</Button>
      </BottomBar>
      {ask === 'start' && (
        <Sheet title="미탑승자가 있어요" onClose={() => setAsk(null)}>
          <p className="sub">{waiting.length}명은 탑승이 확인되지 않아 노쇼로 기록돼요. 출발할까요?</p>
          <Button onClick={start}>출발</Button>
          <Button kind="link" onClick={() => setAsk(null)}>기다리기</Button>
        </Sheet>
      )}
      {ask === 'noshow' && (
        <Sheet title="노쇼 신고" onClose={() => setAsk(null)}>
          {!late && <p className="notice">출발 시각({hhmm(r.departAt)})이 지나야 신고할 수 있어요.</p>}
          {waiting.map((b) => (
            <div key={b.id} className="between">
              <span style={{ fontSize: 17 }}>{s.users[b.riderId].nickname} · {b.dropoff} 하차</span>
              <Button kind="danger" small style={{ width: 'auto' }} disabled={!late} onClick={() => { act({ type: 'reportNoShow', bookingId: b.id }); setAsk(null); }}>신고</Button>
            </div>
          ))}
        </Sheet>
      )}
    </>
  );
}

// ---------- D7 운행 중 · 도착 (16쪽) ----------
export function Driving() {
  const { s, screen, act, push } = usePhone();
  const r = s.rides[screen.p!.rideId];
  const stops = activeStops(s, r);
  const onboard = bookingsOf(s, r.id).filter((b) => ['boarded', 'arrival_confirmed', 'disputed', 'resolved'].includes(b.status));
  const who = (st: Station) => onboard.filter((b) => b.dropoff === st).map((b) => s.users[b.riderId].nickname);
  const firstStop = stops[0];
  const items: TimelineItem[] = [
    { t: '학교', s: '출발 완료', state: 'done' },
    ...r.stops.map<TimelineItem>((st) => {
      const names = who(st);
      if (!stops.includes(st)) return { t: st, s: '정차 없음 · 내리는 탑승자 없음', state: 'skip' };
      const tail = names.length ? ` · ${names.join(', ')} 하차` : '';
      return { t: st, s: `${st === r.terminal ? '종착역' : '도착 예정'}${tail}`, state: r.status === 'in_progress' ? (st === firstStop ? 'now' : undefined) : 'done' };
    }),
  ];
  const confirmed = onboard.filter((b) => b.status !== 'boarded').length;
  return (
    <>
      <Header title={r.status === 'in_progress' ? '운행 중' : '도착 확인 현황'} />
      <div className="body">
        <Timeline items={items} />
        {r.status === 'in_progress' ? (
          <>
            <div className="notice">목적지에 도착해 [도착]을 누르면 탑승자에게 도착 알림이 가요. 탑승자 전원이 확인하면 완료 실적에 반영돼요.</div>
            <div className="notice">내리는 탑승자가 없는 중간역은 자동으로 빠져요.</div>
            <p className="tiny muted">정차 위치는 직접 표시해요 · 실시간 위치는 사용하지 않아요</p>
          </>
        ) : (
          <Card>
            <p className="label" style={{ marginTop: 0 }}>탑승자 도착 확인 {confirmed}/{onboard.length}</p>
            {onboard.map((b) => (
              <div key={b.id} className="between" style={{ padding: '6px 0' }}>
                <span style={{ fontSize: 16 }}>{s.users[b.riderId].nickname} · {b.dropoff}</span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <Chip tone={b.status === 'boarded' ? 'yellow' : b.status === 'disputed' ? 'red' : 'green'}>
                    {b.status === 'boarded' ? '확인 대기' : b.status === 'disputed' ? '이의제기' : b.autoConfirmed ? '자동 확인' : '확인'}
                  </Chip>
                  {r.status === 'completed' && !b.driverRated && b.status !== 'boarded' && (
                    <Button kind="link" style={{ width: 'auto' }} onClick={() => push('P10', { bookingId: b.id, by: 'driver' })}>평가</Button>
                  )}
                </span>
              </div>
            ))}
          </Card>
        )}
        {r.status === 'arrived' && <div className="notice blue">탑승자 전원이 확인하면 완료 실적에 반영돼요. 24시간 무응답이면 자동 확인돼요.</div>}
        {r.status === 'held' && <div className="notice red">이의제기가 접수되어 관리자 결정 전까지 실적이 보류돼요.</div>}
        {r.status === 'void' && <div className="notice red">관리자 결정으로 이 운행은 실적에 반영되지 않았어요.</div>}
      </div>
      {r.status === 'in_progress' && <BottomBar><Button onClick={() => act({ type: 'arriveRide', rideId: r.id })}>도착</Button></BottomBar>}
      {r.status === 'completed' && <BottomBar><Button onClick={() => push('D8')}>실적 · 포인트 보기</Button></BottomBar>}
    </>
  );
}

// ---------- D8 포인트 (17쪽) ----------
export function Points() {
  const { s, me, push } = usePhone();
  const n = s.completedRides[me!.id] ?? 0;
  const k = n > 0 && n % N === 0 ? N : n % N;
  const bal = balance(s, me!.id);
  const minItem = Math.min(...ITEMS.map((i) => i.points));
  const entries = s.points.filter((p) => p.driverId === me!.id).reverse();
  const fresh = entries.find((p) => p.kind === 'earn' && s.now - p.at < 10 * MIN && p.key.startsWith('milestone'));
  const held = ridesOf(s, me!.id, ['held']).length;
  const done = ridesOf(s, me!.id, ['completed']);
  const vouchers = s.redemptions.filter((r) => r.driverId === me!.id).length;
  return (
    <>
      <Header title="포인트" />
      <div className="body">
        <Card className={fresh ? 'celebrate' : ''}>
          <p className="small muted">보유 포인트</p>
          <p className="big-num">{pts(bal)}</p>
          <p style={{ display: 'flex', gap: 6 }}>
            <Chip tone={bal >= minItem ? 'green' : 'gray'}>{bal >= minItem ? '교환 가능' : '교환 전 적립 중'}</Chip>
            {fresh && <Chip tone="blue">+{pts(fresh.amount)} 지급</Chip>}
          </p>
        </Card>
        {/* 시안의 '정산대기' 카드 자리 — 완료 운행 실적 */}
        <Card>
          <div className="between">
            <div>
              <p className="title">완료 운행 실적 {k}/{N}</p>
              <p className="small muted">{N}회마다 {pts(REWARD)} · 누적 {n}회</p>
            </div>
            {held > 0 && <Chip tone="red">실적 보류 {held}건</Chip>}
          </div>
          <div className="progress" style={{ marginTop: 6 }}><i style={{ width: `${(k / N) * 100}%` }} /></div>
        </Card>
        <Button onClick={() => push('D9')}>기프티콘 교환</Button>
        {vouchers > 0 && <Button kind="link" onClick={() => push('D10')}>내 기프티콘 {vouchers}개</Button>}
        <p className="label">적립 내역</p>
        {entries.length === 0 && <p className="small muted">아직 내역이 없어요</p>}
        <div>
          {entries.map((p) => (
            <div key={p.id} className="list-row">
              <span>{md(p.at)} · {p.memo}</span>
              <b className={p.kind === 'spend' ? 'minus' : ''}>{p.kind === 'earn' ? '+' : '−'}{pts(p.amount)}</b>
            </div>
          ))}
        </div>
        <p className="label">완료 운행</p>
        {done.length === 0 && <p className="small muted">완료한 운행이 없어요</p>}
        {done.map((r) => {
          const ratings = bookingsOf(s, r.id).map((b) => b.riderRating).filter((x) => x !== undefined);
          const up = ratings.filter(Boolean).length;
          return (
            <Card key={r.id} onClick={() => push('D7', { rideId: r.id })}>
              <div className="between">
                <div>
                  <p className="title">{md(r.departAt)}</p>
                  <p className="small muted">학교 → {r.terminal} · 받은 평가</p>
                </div>
                {ratings.length === 0 ? <Chip tone="gray">평가 전</Chip> : up >= ratings.length - up ? <Chip tone="green">긍정</Chip> : <Chip tone="red">부정</Chip>}
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

// ---------- D9 기프티콘 교환 (17쪽 '출금 신청' 배치) ----------
export function Redeem() {
  const { s, me, act, replace } = usePhone();
  const bal = balance(s, me!.id);
  const [itemId, setItemId] = useState<string | null>(ITEMS.find((i) => i.points <= bal)?.id ?? null);
  const [requestId] = useState(() => `${me!.id}-${Date.now()}`); // 이 화면에서의 교환 요청은 한 번만 반영
  const item = ITEMS.find((i) => i.id === itemId);
  return (
    <>
      <Header title="기프티콘 교환" />
      <div className="body">
        <Card>
          <p className="small muted">교환 가능 포인트</p>
          <p className="big-num">{pts(bal)}</p>
        </Card>
        <p className="label">교환 상품</p>
        <div role="radiogroup" aria-label="교환 상품" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ITEMS.map((i) => {
            const short = bal < i.points;
            return (
              <button key={i.id} role="radio" aria-checked={i.id === itemId} disabled={short} className={`card ${i.id === itemId ? 'selected' : ''} ${short ? 'dim' : ''}`} onClick={() => setItemId(i.id)}>
                <div className="between">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 700 }}><Icon name="gift" size={22} />{i.name}</span>
                  <span style={{ fontSize: 17, fontWeight: 700 }}>{short ? <span className="small muted">{pts(i.points - bal)} 부족</span> : pts(i.points)}</span>
                </div>
              </button>
            );
          })}
        </div>
        <p className="label">받을 곳</p>
        <div className="box"><Icon name="gift" size={22} /><span style={{ flex: 1 }}>앱 안 보관함 (내 기프티콘)</span></div>
        <div className="notice">교환하면 포인트가 바로 차감되고 기프티콘이 보관함에 들어가요. <span className="demo-tag">시연용</span>실제 기프티콘은 발급되지 않아요.</div>
      </div>
      <BottomBar>
        <Button disabled={!item} onClick={() => { act({ type: 'redeem', driverId: me!.id, itemId: item!.id, requestId }); replace('D10'); }}>
          {item ? `${pts(item.points)} ${item.name} 교환` : '교환할 상품을 골라요'}
        </Button>
      </BottomBar>
    </>
  );
}

// ---------- D10 내 기프티콘 (시안 없음 — 카드 패턴) ----------
export function Vouchers() {
  const { s, me, tab } = usePhone();
  const list = s.redemptions.filter((r) => r.driverId === me!.id).reverse();
  return (
    <>
      <Header title="내 기프티콘" />
      <div className="body">
        <div className="notice red"><span className="demo-tag">시연용</span>아래 코드는 가상 코드이며 실제로 사용할 수 없어요.</div>
        {list.length === 0 && <Empty text="교환한 기프티콘이 없어요" />}
        {list.map((r) => (
          <Card key={r.id} className="voucher">
            <div className="between"><p className="title">{r.name}</p><Chip tone="blue">{pts(r.points)}</Chip></div>
            <p className="voucher-code">{r.voucherCode}</p>
            <p className="tiny muted">{ymd(r.at)} 교환</p>
          </Card>
        ))}
      </div>
      <BottomBar><Button kind="outline" onClick={() => tab('D8')}>포인트로 돌아가기</Button></BottomBar>
    </>
  );
}

