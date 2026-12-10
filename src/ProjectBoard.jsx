// 📐 v21 · 설계용역 현황판 (오피스 화면 위 모달)
//   ① 목록: 용역명 | 기간 | 금액(백만원) | 분담업체 | 책임기술자 | 진행상황  · [+ 새 용역 등록] · [엑셀(CSV) 백업 다운로드]
//   ② 상세: [← 목록으로] · 기본 정보 수정 · 계약 → 1차수(착수→선금→준공) → 2차수(착수→선금→준공) 가로 타임라인
//            · 수정계약(1차~n차) 마커 · 차수/수정계약 편집 후 저장
import { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { Sheet, sysMsg, askConfirm } from './UI'
import { kstToday } from './notes'
import { initProjects, saveProject, softDelete, restoreProject, newPhase, periodText, shortDate, money, amountText, downloadCsv, seedState, fillSeeds, SEED_COUNT, progressOf, upcomingSteps, ddayText } from './projects'

const fail = (e) => (console.warn(e), sysMsg('⚠️ 저장하지 못했어요. (Firebase 보안 규칙을 확인해 주세요)'))
const blank = () => ({ name: '', client: '', start: '', end: '', periodNote: '', amount: '', amountNote: '', partners: '', engineer: '', status: '', phases: [newPhase(1), newPhase(2)], amendments: [] })

export default function ProjectBoard({ onClose }) {
  const all = useStore((s) => s.projects)
  const loaded = useStore((s) => s.projectsLoaded)
  const [view, setView] = useState({ id: null }) // id: null 목록 · 'new' 새 용역 · 그 외 상세
  const [q, setQ] = useState('')
  const [showHidden, setShowHidden] = useState(false)
  const [dirty, setDirty] = useState(false)
  useEffect(() => initProjects(), [])
  const live = all.filter((p) => !p.isDeleted)
  const hidden = all.filter((p) => p.isDeleted)
  const [pm, setPm] = useState('') // '' = 전체
  const [sort, setSort] = useState({ key: null, dir: 1 }) // key: name | period | amount | pm · dir 1 ▲ / -1 ▼
  const today = kstToday()
  // 등록된 PM 자동 추출 (용역 많은 순)
  const pms = useMemo(() => {
    const c = {}
    for (const p of all) if (!p.isDeleted && p.engineer.trim()) c[p.engineer.trim()] = (c[p.engineer.trim()] || 0) + 1
    return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
  }, [all])
  const shown = useMemo(() => {
    let base = showHidden ? hidden : live
    if (pm) base = base.filter((p) => p.engineer.trim() === pm)
    const k = q.trim()
    if (k) base = base.filter((p) => [p.name, p.client, p.partners, p.engineer, p.status].join(' ').includes(k))
    if (!sort.key) return base
    // 빈 값은 정렬 방향과 상관없이 항상 맨 아래
    const val = (p) =>
      sort.key === 'name' ? p.name : sort.key === 'pm' ? p.engineer.trim() : sort.key === 'amount' ? p.amount : p.end || null
    return [...base].sort((a, b) => {
      const va = val(a)
      const vb = val(b)
      const ea = va === null || va === undefined || va === ''
      const eb = vb === null || vb === undefined || vb === ''
      if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1
      const c = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'ko', { numeric: true })
      return (c || a.name.localeCompare(b.name, 'ko', { numeric: true })) * (c ? sort.dir : 1)
    })
  }, [all, q, showHidden, pm, sort])
  const up = useMemo(() => upcomingSteps(all, today, 30), [all, today])
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }))
  const Th = ({ k, children, className = '' }) => (
    <th className={'pb-sort ' + className + (sort.key === k ? ' on' : '')} onClick={() => sortBy(k)} title="클릭할 때마다 오름차순 ▲ / 내림차순 ▼">
      {children}
      <span className="arr">{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
    </th>
  )
  const leave = (fn) => {
    if (!dirty) return fn()
    askConfirm({ title: '저장하지 않은 변경 내용이 있어요. 나갈까요?', okText: '저장 안 하고 나가기', danger: true, onOk: () => (setDirty(false), fn()) })
  }
  const close = () => leave(onClose)
  const backup = () => {
    const n = downloadCsv(all)
    sysMsg(`📥 설계용역 ${all.length}건(숨김 포함) · ${n}줄을 CSV로 내려받았어요.`)
  }
  const seeds = seedState(all)
  const fillDefault = () =>
    askConfirm({
      title: `기본 설계용역 ${SEED_COUNT}건 중 ${seeds.missing ? `빠진 ${seeds.missing}건을 등록` : ''}${seeds.missing && seeds.hidden ? '하고 ' : ''}${seeds.hidden ? `숨긴 ${seeds.hidden}건을 다시 꺼낼` : '할'}까요? (이미 있는 용역은 그대로 둬요)`,
      okText: '채우기',
      onOk: () => {
        // 실시간 동기화된 최신 목록 기준 (숨긴 것 포함)
        const existing = Object.fromEntries(useStore.getState().projects.map((p) => [p.id, p]))
        fillSeeds(existing, { restoreHidden: true })
          .then((n) => sysMsg(`📋 기본 설계용역 ${n}건을 등록·복구했어요.`))
          .catch(fail)
      },
    })
  const cur = view.id && view.id !== 'new' ? all.find((p) => p.id === view.id) : null
  return (
    <Sheet onClose={close} wide className="pb-sheet">
      <div className="pb-head">
        <h2>📐 설계용역 현황판</h2>
        <div className="pb-head-r">
          <button className="pb-csv" onClick={backup} title="전체 용역(숨김 포함)과 차수별 진행 내역을 엑셀에서 열 수 있는 CSV로 저장">
            📥 엑셀(CSV) 백업 다운로드
          </button>
          {!view.id && (
            <button className="go small" onClick={() => setView({ id: 'new' })}>
              + 새 용역 등록
            </button>
          )}
        </div>
      </div>
      {!view.id ? (
        <>
          <div className="pb-tools">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 용역명 · 발주처 · 업체 · 담당PM · 진행상황 검색" />
            <span className="pb-count">
              {showHidden ? `숨긴 용역 ${hidden.length}건` : `진행 용역 ${live.length}건`}
            </span>
            {loaded && !showHidden && (seeds.missing > 0 || seeds.hidden > 0) && (
              <button className="pb-seed" onClick={fillDefault} title="화이트보드 기본 설계용역 8건 중 빠진 것만 한 번에 등록 (이미 있는 건 그대로)">
                📋 기본 {SEED_COUNT}건 채우기 ({seeds.missing + seeds.hidden})
              </button>
            )}
            <button className={'pb-hidden' + (showHidden ? ' on' : '')} onClick={() => setShowHidden(!showHidden)}>
              {showHidden ? '← 목록으로' : `🗂️ 숨긴 용역 ${hidden.length}`}
            </button>
          </div>
          <div className="pb-pms">
            <span className="lbl">👤 책임기술자</span>
            <button className={!pm ? 'on' : ''} onClick={() => setPm('')}>
              전체 <em>{live.length}</em>
            </button>
            {pms.map(([n, c]) => (
              <button key={n} className={pm === n ? 'on' : ''} onClick={() => setPm(pm === n ? '' : n)}>
                {n} <em>{c}</em>
              </button>
            ))}
            {sort.key && (
              <button className="reset" onClick={() => setSort({ key: null, dir: 1 })} title="기본 순서(시작일 최신순)로">
                정렬 해제
              </button>
            )}
          </div>
          <div className={'pb-upcoming' + (up.length ? '' : ' empty')}>
            <span className="lbl">📅 다가오는 일정 <small>D-30 이내</small></span>
            {up.length === 0 && <span className="none">30일 이내 착수·선금·준공 일정이 없어요</span>}
            {up.map((x, i) => (
              <button
                key={i}
                className={'pb-up ' + (x.n < 0 ? 'late' : x.n <= 7 ? 'urgent' : 'soon')}
                onClick={() => setView({ id: x.project.id })}
                title={`${x.project.name} · ${x.name} · ${x.date}${x.n < 0 ? ' · 날짜가 지났는데 완료 체크가 안 됐어요' : ''}`}
              >
                <b>[{x.project.name}]</b> {x.name} <strong>{x.n < 0 ? `확인필요 ${ddayText(x.n)}` : ddayText(x.n)}</strong> <span>({shortDate(x.date)})</span>
              </button>
            ))}
          </div>
          <div className="pb-table-wrap">
            <table className="pb-table">
              <thead>
                <tr>
                  <Th k="name">용역명</Th>
                  <Th k="period">기간 (마감임박순)</Th>
                  <Th k="amount" className="r">금액(백만원)</Th>
                  <th>분담업체</th>
                  <Th k="pm">책임기술자(PM)</Th>
                  <th>진행상황</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {!loaded && (
                  <tr>
                    <td colSpan={7} className="pb-empty">불러오는 중…</td>
                  </tr>
                )}
                {loaded && shown.length === 0 && (
                  <tr>
                    <td colSpan={7} className="pb-empty">
                      {showHidden ? '숨긴 용역이 없어요.' : q ? '검색 결과가 없어요.' : '등록된 용역이 없어요. [+ 새 용역 등록]으로 추가해 주세요.'}
                    </td>
                  </tr>
                )}
                {shown.map((p) => (
                  <tr key={p.id} className={p.isDeleted ? 'del' : ''}>
                    <td>
                      <button className="pb-name" onClick={() => setView({ id: p.id })} title="상세 · 타임라인 보기">
                        {p.name}
                      </button>
                      {p.client && <div className="pb-client">발주처 · {p.client}</div>}
                    </td>
                    <td className="nw">{periodText(p)}</td>
                    <td className="r nw">
                      {money(p.amount)}
                      {p.amountNote && <div className="pb-anote">({p.amountNote})</div>}
                    </td>
                    <td>{p.partners}</td>
                    <td className="nw">{p.engineer}</td>
                    <td>
                      {(() => {
                        if (p.isDeleted) return null
                        const g = progressOf(p, today)
                        return (
                          <span className={'pb-prog ' + g.kind} title={g.step ? `${g.step.name} · ${g.step.date}${g.more ? ` (확인필요 ${g.more}건 더)` : ''}` : ''}>
                            {g.kind === 'late' ? '⚠️ ' : g.kind === 'soon' ? '⏰ ' : g.kind === 'done' ? '✅ ' : ''}
                            {g.text}
                            {g.more ? ` 외 ${g.more}` : ''}
                          </span>
                        )
                      })()}
                      {p.status && <span className="pb-status">{p.status}</span>}
                    </td>
                    <td className="nw pb-act">
                      {p.isDeleted ? (
                        <button onClick={() => restoreProject(p).then(() => sysMsg(`↩️ '${p.name}' 용역을 다시 목록에 꺼냈어요.`)).catch(fail)}>↩️ 복구</button>
                      ) : (
                        <button
                          className="del"
                          onClick={() =>
                            askConfirm({
                              title: `'${p.name}' 용역을 목록에서 숨길까요?`,
                              okText: '숨기기',
                              danger: true,
                              onOk: () => softDelete(p).then(() => sysMsg(`🗂️ '${p.name}' 용역을 숨겼어요. (DB에는 그대로 남아 있어 [숨긴 용역]에서 복구할 수 있어요)`)).catch(fail),
                            })
                          }
                        >
                          삭제
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pb-foot">🛡️ [삭제]는 목록에서 숨기기만 하고 DB에는 그대로 남아요 · 저장할 때마다 변경 기록도 따로 쌓여요 · 정기적으로 CSV 백업을 받아 두면 더 안전해요</p>
        </>
      ) : (
        <ProjectDetail
          key={view.id}
          project={view.id === 'new' ? null : cur}
          onBack={() => leave(() => setView({ id: null }))}
          onSaved={(id) => (setDirty(false), setView({ id }))}
          setDirty={setDirty}
        />
      )}
    </Sheet>
  )
}

/* ═════════════════════ 상세 · 타임라인 ═════════════════════ */
function ProjectDetail({ project, onBack, onSaved, setDirty }) {
  const [f, setF] = useState(() => (project ? JSON.parse(JSON.stringify(project)) : blank()))
  const [busy, setBusy] = useState(false)
  const isNew = !project
  const upd = (patch) => {
    setF((o) => ({ ...o, ...patch }))
    setDirty(true)
  }
  const updPhase = (i, patch) => upd({ phases: f.phases.map((p, k) => (k === i ? { ...p, ...patch } : p)) })
  const updAmend = (i, patch) => upd({ amendments: f.amendments.map((a, k) => (k === i ? { ...a, ...patch } : a)) })
  const save = async () => {
    if (!f.name.trim()) return sysMsg('ℹ️ 용역명을 입력해 주세요.')
    if (f.start && f.end && f.end < f.start) return sysMsg('ℹ️ 종료일이 시작일보다 빨라요.')
    setBusy(true)
    try {
      const id = await saveProject({ ...f, amendments: [...f.amendments].sort((a, b) => a.no - b.no) })
      sysMsg(`💾 '${f.name.trim()}' 용역을 ${isNew ? '등록' : '저장'}했어요.`)
      onSaved(id)
    } catch (e) {
      fail(e)
    }
    setBusy(false)
  }
  if (!isNew && !project) return <p className="pb-empty">이 용역을 찾을 수 없어요. <button onClick={onBack}>← 목록으로</button></p>
  return (
    <div className="pd">
      <div className="pd-bar">
        <button className="pd-back" onClick={onBack}>
          ← 목록으로
        </button>
        <b className="pd-title">{f.name || '새 용역'}</b>
        {project && project.updatedAt > 0 && (
          <span className="pd-upd">
            최종 수정 {new Date(project.updatedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {project.updatedBy}
          </span>
        )}
        <button className="go small pd-save" onClick={save} disabled={busy}>
          {busy ? '저장 중…' : isNew ? '💾 등록' : '💾 저장'}
        </button>
      </div>

      {/* 기본 정보 */}
      <div className="pd-form">
        <label className="w3">
          용역명
          <input value={f.name} maxLength={60} onChange={(e) => upd({ name: e.target.value })} placeholder="예: 23-D-00부대 설계용역 (B540)" />
        </label>
        <label className="w2">
          발주처
          <input value={f.client || ''} maxLength={40} onChange={(e) => upd({ client: e.target.value })} placeholder="예: 시설본부" />
        </label>
        <label>
          책임기술자 (담당PM)
          <input value={f.engineer} maxLength={30} onChange={(e) => upd({ engineer: e.target.value })} placeholder="예: 변소영" />
        </label>
        <label>
          기간 시작 (계약일)
          <input type="date" value={f.start} onChange={(e) => upd({ start: e.target.value })} />
        </label>
        <label>
          기간 종료
          <input type="date" value={f.end} onChange={(e) => upd({ end: e.target.value })} />
        </label>
        <label>
          기간 비고
          <input value={f.periodNote || ''} maxLength={30} onChange={(e) => upd({ periodNote: e.target.value })} placeholder="예: (12.31)" />
        </label>
        <label>
          금액 (백만원)
          <input value={f.amount ?? ''} inputMode="decimal" onChange={(e) => upd({ amount: e.target.value.replace(/[^\d.]/g, '') })} placeholder="예: 887" />
        </label>
        <label className="w2">
          금액 비고
          <input value={f.amountNote || ''} maxLength={30} onChange={(e) => upd({ amountNote: e.target.value })} placeholder="예: 1차수 448 / 총차" />
        </label>
        <label className="w3">
          분담업체
          <input value={f.partners} maxLength={100} onChange={(e) => upd({ partners: e.target.value })} placeholder="예: 씨에이, 한양, 한국종합" />
        </label>
        <label className="w3">
          진행상황 (비고)
          <input value={f.status} maxLength={100} onChange={(e) => upd({ status: e.target.value })} placeholder="예: 공기연장, 수정계약(6차)" />
        </label>
        <div className="pd-period">
          목록 표시: 기간 {periodText(f) || '—'} · 금액 {amountText(f) || '—'}
        </div>
      </div>

      {/* 타임라인 */}
      <Timeline f={f} />

      {/* 차수 편집 */}
      <div className="pd-edit">
        <section>
          <div className="pd-sec-h">
            <b>📌 차수별 진행</b>
            <button onClick={() => upd({ phases: [...f.phases, newPhase(f.phases.length + 1)] })}>+ 차수 추가</button>
          </div>
          <div className="pd-phases">
            {f.phases.map((p, i) => (
              <div key={i} className="pd-phase">
                <div className="pd-phase-h">
                  <input className="lbl" value={p.label} maxLength={20} onChange={(e) => updPhase(i, { label: e.target.value })} />
                  <button
                    className="x"
                    title="이 차수 빼기"
                    onClick={() => askConfirm({ title: `${p.label}를 뺄까요? (저장해야 반영돼요)`, okText: '빼기', danger: true, onOk: () => upd({ phases: f.phases.filter((_, k) => k !== i) }) })}
                  >
                    ✕
                  </button>
                </div>
                <div className="pd-steps">
                  <StepDate title="착수일" date={p.start} done={p.startDone} onDate={(v) => updPhase(i, { start: v })} onDone={(v) => updPhase(i, { startDone: v })} />
                  <StepDate
                    title={<input className="sub-lbl" value={p.payLabel} maxLength={20} onChange={(e) => updPhase(i, { payLabel: e.target.value })} title="단계 이름 (기본: 선금)" />}
                    date={p.payDate}
                    done={p.payDone}
                    onDate={(v) => updPhase(i, { payDate: v })}
                    onDone={(v) => updPhase(i, { payDone: v })}
                  />
                  <StepDate title="준공일" date={p.end} done={p.endDone} onDate={(v) => updPhase(i, { end: v })} onDone={(v) => updPhase(i, { endDone: v })} />
                  <label>
                    {p.payLabel || '지급'} 금액 (백만원)
                    <input value={p.payAmount ?? ''} inputMode="decimal" onChange={(e) => updPhase(i, { payAmount: e.target.value.replace(/[^\d.]/g, '') })} />
                  </label>
                  <label>
                    차수 금액 (백만원)
                    <input value={p.amount ?? ''} inputMode="decimal" onChange={(e) => updPhase(i, { amount: e.target.value.replace(/[^\d.]/g, '') })} />
                  </label>
                  <label className="memo">
                    메모
                    <input value={p.memo} maxLength={100} onChange={(e) => updPhase(i, { memo: e.target.value })} placeholder="예: 기본설계" />
                  </label>
                </div>
              </div>
            ))}
            {f.phases.length === 0 && <p className="pb-empty">차수가 없어요. [+ 차수 추가]를 눌러 주세요.</p>}
          </div>
        </section>
        <section>
          <div className="pd-sec-h">
            <b>✏️ 수정계약</b>
            <button onClick={() => upd({ amendments: [...f.amendments, { no: (f.amendments.reduce((m, a) => Math.max(m, a.no), 0) || 0) + 1, date: '', memo: '' }] })}>+ 수정계약 추가</button>
          </div>
          <div className="pd-amends">
            {f.amendments.length === 0 && <p className="pb-empty">수정계약 내역이 없어요.</p>}
            {f.amendments.map((a, i) => (
              <div key={i} className="pd-amend">
                <span className="no">
                  <input value={a.no} inputMode="numeric" onChange={(e) => updAmend(i, { no: Number(e.target.value.replace(/\D/g, '')) || 1 })} />차
                </span>
                <input type="date" value={a.date} onChange={(e) => updAmend(i, { date: e.target.value })} />
                <input className="memo" value={a.memo} maxLength={100} onChange={(e) => updAmend(i, { memo: e.target.value })} placeholder="내용 (예: 공기연장 6개월, 금액 +32)" />
                <button className="x" onClick={() => upd({ amendments: f.amendments.filter((_, k) => k !== i) })} title="빼기">
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="pd-foot">
        <span>💡 날짜를 넣으면 위 타임라인에 바로 반영돼요 · 저장해야 다른 직원에게도 보여요</span>
        <button className="go small" onClick={save} disabled={busy}>
          {busy ? '저장 중…' : isNew ? '💾 등록' : '💾 저장'}
        </button>
      </div>
    </div>
  )
}

/* 단계 날짜 + [완료(청구/수령)] 체크 */
function StepDate({ title, date, done, onDate, onDone }) {
  const today = kstToday()
  const late = date && !done && date < today
  return (
    <div className={'pd-step' + (done ? ' done' : late ? ' late' : '')}>
      <span className="t">{title}</span>
      <input type="date" value={date} onChange={(e) => onDate(e.target.value)} />
      <label className="pd-done">
        <input type="checkbox" checked={!!done} onChange={(e) => onDone(e.target.checked)} /> 완료(청구/수령)
        {late && <em>확인필요</em>}
      </label>
    </div>
  )
}

/* ───────── 가로 타임라인 ───────── */
function Timeline({ f }) {
  const today = kstToday()
  const { nodes, bands, marks, undated, ticks, todayX } = useMemo(() => {
    // 순서: 계약 → (차수: 착수 → 선금/기성 → 준공) … → 기간 종료
    const seq = [{ k: 'contract', l: '계약', d: f.start, phase: -1 }]
    f.phases.forEach((p, i) => {
      seq.push({ k: 'start', l: `${p.label} 착수`, short: '착수', d: p.start, phase: i, chk: !!p.startDone })
      seq.push({ k: 'pay', l: `${p.payLabel}`, short: p.payLabel, d: p.payDate, phase: i, amt: p.payAmount, chk: !!p.payDone })
      seq.push({ k: 'end', l: `${p.label} 준공`, short: '준공', d: p.end, phase: i, chk: !!p.endDone })
    })
    if (f.end) seq.push({ k: 'final', l: '기간 종료', d: f.end, phase: -1 })
    const dated = seq.map((n) => n.d).concat(f.amendments.map((a) => a.date)).filter(Boolean).sort()
    const t = (d) => Date.parse(d + 'T00:00:00Z')
    let min = dated.length ? t(dated[0]) : 0
    let max = dated.length ? t(dated[dated.length - 1]) : 1
    if (max - min < 864e5 * 30) max = min + 864e5 * 30
    const pad = (max - min) * 0.04
    min -= pad
    max += pad
    const X = (d) => 3 + ((t(d) - min) / (max - min)) * 94 // %
    // 날짜 없는 단계는 앞뒤 날짜 사이에 순서대로 끼워 넣기
    const xs = seq.map((n) => (n.d ? X(n.d) : null))
    if (xs.every((x) => x === null)) xs.forEach((_, i) => (xs[i] = 3 + (i / Math.max(1, seq.length - 1)) * 94))
    else
      for (let i = 0; i < xs.length; i++) {
        if (xs[i] !== null) continue
        let a = i - 1
        while (a >= 0 && xs[a] === null) a--
        let b = i + 1
        while (b < xs.length && xs[b] === null) b++
        const xa = a >= 0 ? xs[a] : 3
        const xb = b < xs.length ? xs[b] : 97
        const ia = a >= 0 ? a : -1
        const ib = b < xs.length ? b : xs.length
        xs[i] = xa + ((xb - xa) * (i - ia)) / (ib - ia)
      }
    // 상태: 완료 체크 → 완료 / 날짜 지났는데 미체크 → 확인필요 / 그 외 예정 (계약·기간 종료는 날짜 기준)
    const nodes = seq.map((n, i) => ({
      ...n,
      x: xs[i],
      st: n.chk ? 'done' : !n.d ? 'none' : n.phase < 0 ? (n.d <= today ? 'done' : 'todo') : n.d < today ? 'late' : 'todo',
    }))
    // 라벨이 겹치지 않도록 3줄(lane)에 나눠 배치
    const lastX = [-99, -99, -99]
    nodes
      .map((n, i) => i)
      .sort((a, b) => nodes[a].x - nodes[b].x)
      .forEach((i) => {
        let l = lastX.findIndex((x) => nodes[i].x - x >= 7.5)
        if (l < 0) l = lastX.indexOf(Math.min(...lastX))
        nodes[i].lane = l
        lastX[l] = nodes[i].x
      })
    const bands = f.phases.map((p, i) => {
      const ns = nodes.filter((n) => n.phase === i)
      return { label: p.label, x1: Math.min(...ns.map((n) => n.x)), x2: Math.max(...ns.map((n) => n.x)), i }
    })
    const marks = f.amendments.filter((a) => a.date).map((a) => ({ ...a, x: X(a.date) }))
    const undated = f.amendments.filter((a) => !a.date)
    // 연도 눈금
    const ticks = []
    if (dated.length) {
      const y0 = new Date(min).getUTCFullYear()
      const y1 = new Date(max).getUTCFullYear()
      for (let y = y0 + 1; y <= y1; y++) {
        const d = `${y}-01-01`
        ticks.push({ y, x: X(d) })
      }
    }
    const todayX = dated.length && t(today) >= min && t(today) <= max ? X(today) : null
    return { nodes, bands, marks, undated, ticks, todayX }
  }, [f, today])
  return (
    <div className="tl">
      <div className="tl-legend">
        <span>
          <i className="done" /> 완료(청구/수령)
        </span>
        <span>
          <i className="late" /> 확인필요(지났는데 미완료)
        </span>
        <span>
          <i className="todo" /> 예정
        </span>
        <span>
          <i className="none" /> 날짜 미입력
        </span>
        <span>
          <i className="amd" /> 수정계약
        </span>
      </div>
      <div className="tl-track">
        {ticks.map((k) => (
          <div key={k.y} className="tl-tick" style={{ left: k.x + '%' }}>
            <span>{k.y}</span>
          </div>
        ))}
        {bands.map((b) => (
          <div key={b.i} className={'tl-band b' + (b.i % 4)} style={{ left: b.x1 + '%', width: Math.max(1.5, b.x2 - b.x1) + '%' }}>
            <span>{b.label}</span>
          </div>
        ))}
        <div className="tl-line" />
        {todayX !== null && (
          <div className="tl-today" style={{ left: todayX + '%' }}>
            <span>오늘</span>
          </div>
        )}
        {marks.map((m, i) => (
          <div key={i} className="tl-amd" style={{ left: m.x + '%' }} title={`수정계약 ${m.no}차 · ${m.date}${m.memo ? ' · ' + m.memo : ''}`}>
            <b>수정 {m.no}차</b>
            <i />
          </div>
        ))}
        {nodes.map((n, i) => (
          <div key={i} className={`tl-node ${n.k} ${n.st} lane${n.lane}`} style={{ left: n.x + '%' }} title={`${n.l}${n.d ? ' · ' + n.d : ' · 날짜 미입력'}${n.st === 'late' ? ' · 확인필요' : n.chk ? ' · 완료' : ''}${n.amt ? ` · ${money(n.amt)}백만원` : ''}`}>
            <span className="dot" />
            <span className="lab">
              <b>{n.k === 'contract' || n.k === 'final' ? n.l : n.short}</b>
              <em>{n.d ? shortDate(n.d) : '—'}</em>
            </span>
          </div>
        ))}
      </div>
      {undated.length > 0 && (
        <div className="tl-undated">
          날짜 미입력 수정계약:{' '}
          {undated.map((a, i) => (
            <span key={i}>수정 {a.no}차</span>
          ))}
        </div>
      )}
    </div>
  )
}
