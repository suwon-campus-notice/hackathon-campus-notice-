import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Body, BottomActions, Screen, TopBar } from '../../components/layout'
import { Button, Card, Chip, cx, Notice } from '../../components/ui'
import { WINDOW_END, WINDOW_START } from '../../lib/availability'
import { formatHour } from '../../lib/format'
import { availabilityActions, scheduleActions } from '../../store'
import { DAY_LABELS, type Day } from '../../types'
import { CustomPicks, type CustomPick } from './CustomPicks'
import { useMemberTeam } from './scheduleHelpers'
import { membersAt, teamAvailability } from './teamAvailability'

const SPAN = WINDOW_END - WINDOW_START
/** 투표 후보 최대 개수 (추천 시간 + 직접 추가한 시간) */
const MAX_OPTIONS = 6
const pct = (h: number) => `${((h - WINDOW_START) / SPAN) * 100}%`

/** 공통 가능 시간: 추천 시간, 요일별 막대, 격자, 투표 올리기 */
export function AvailabilityPage() {
  const { s, team, me } = useMemberTeam()
  const navigate = useNavigate()
  const [custom, setCustom] = useState<CustomPick[]>([])
  const [hover, setHover] = useState<Cell | null>(null)
  const [pinned, setPinned] = useState<Cell | null>(null)
  const teamId = team?.id
  // 서버 모드: 화면에 들어올 때마다 최신 공통 가능 시간을 불러온다
  useEffect(() => {
    if (teamId) void availabilityActions.load(teamId)
  }, [teamId])
  if (!team || !me) return <Navigate to="/teams" replace />

  const base = `/teams/${team.id}`
  const { availability, notEntered, entered, loading } = teamAvailability(s, team)
  const { total, days, picks } = availability
  const hasVote = Boolean(s.votes[team.id])
  const recommended: CustomPick[] = picks.map((p) => ({ day: p.day, start: p.start }))
  const options = [...recommended, ...custom]
  const same = (a: CustomPick, b: CustomPick) => a.day === b.day && a.start === b.start
  const canCreate = !hasVote && options.length > 0
  const shown = pinned ?? hover
  const peopleLabel = (n: number) => (n === total ? '전원' : `${n}명`)

  const createVote = async () => {
    if (await scheduleActions.createVote(team.id, options)) {
      navigate(`${base}/vote`)
    }
  }

  return (
    <Screen>
      <TopBar
        title="공통 가능 시간"
        back={{ to: `${base}/schedule` }}
        description="전원이 가능한 시간을 먼저 보여주고, 없는 요일은 가장 많은 인원이 가능한 시간을 보여줘요."
      />
      <Body className="pb-4">
        {notEntered.length > 0 && entered > 0 && (
          <Notice>
            <strong>{notEntered.join(' · ')}</strong>님이 아직 시간표를 입력하지 않았어요. 입력한 {entered}명 기준으로 보여드려요.
          </Notice>
        )}

        {loading ? (
          <Notice tone="neutral">공통 가능 시간을 불러오고 있어요.</Notice>
        ) : entered === 0 ? (
          <Notice tone="neutral">아직 시간표를 입력한 팀원이 없어요. 팀원이 시간표를 입력하면 공통 가능 시간이 보여요.</Notice>
        ) : (
          <>
            <section aria-labelledby="picks-title" className="flex flex-col gap-2">
              <h2 id="picks-title" className="m-0 text-base font-bold">
                추천 시간
              </h2>
              {picks.length === 0 && <p className="m-0 text-sm text-muted">1시간 이상 함께 가능한 시간이 없어요.</p>}
              {picks.map((p) => (
                <div key={`${p.day}-${p.start}`} className="flex min-h-14 items-center gap-3 rounded-control border border-line bg-surface px-4">
                  <span className="text-base font-bold">{p.label}</span>
                  <span className="ml-auto">
                    <Chip tone="accent">
                      {peopleLabel(p.people)} · {p.end - p.start}시간
                    </Chip>
                  </span>
                </div>
              ))}
            </section>

            <section aria-labelledby="days-title" className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h2 id="days-title" className="m-0 text-base font-bold">
                  요일별로 보기
                </h2>
                <div className="flex gap-3 text-xs text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-3 rounded-[3px] bg-accent" />
                    전원
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-3 rounded-[3px] bg-accent-light" />
                    가장 많은 인원
                  </span>
                </div>
              </div>
              <div aria-hidden="true" className="flex justify-between pl-7 pr-10 text-[0.8rem] text-muted">
                {[9, 12, 15, 18, 21].map((h) => (
                  <span key={h}>{h}시</span>
                ))}
              </div>
              {days.map((d) => (
                <div key={d.day} className="flex h-6 items-center gap-2">
                  <span className="w-5 text-[0.95rem] font-medium text-ink-2">{DAY_LABELS[d.day]}</span>
                  <div
                    className="relative h-5 flex-1 cursor-pointer touch-manipulation overflow-hidden rounded-md bg-soft"
                    onPointerMove={(e) => e.pointerType === 'mouse' && setHover({ day: d.day, slot: slotAt(e) })}
                    onPointerLeave={() => setHover(null)}
                    onClick={(e) => {
                      const cell = { day: d.day, slot: slotAt(e) }
                      // 고정된 칸을 다시 누르면 고정 해제
                      setPinned((p) => (p && p.day === cell.day && p.slot === cell.slot ? null : cell))
                    }}
                  >
                    {d.ranges.map((r) => (
                      <div
                        key={r.start}
                        className={cx('pointer-events-none absolute top-0 h-5', d.people === total ? 'bg-accent' : 'bg-accent-light')}
                        style={{ left: pct(r.start), width: `${((r.end - r.start) / SPAN) * 100}%` }}
                      />
                    ))}
                    {shown?.day === d.day && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 h-5 border-x-2 border-[#38bdf8]/40 bg-[#38bdf8]/40 bg-clip-padding"
                        style={{ left: pct(WINDOW_START + shown.slot / 2), width: `${(0.5 / SPAN) * 100}%` }}
                      />
                    )}
                  </div>
                  <span className="w-8 text-right text-xs text-ink-2">{d.ranges.length ? peopleLabel(d.people) : '없음'}</span>
                </div>
              ))}
              <SlotDetail cell={shown} members={shown ? membersAt(s, team, shown.day, WINDOW_START + shown.slot / 2) : null} />
            </section>

            <Card className="p-0">
              <details className="group">
                <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[1.05rem] font-medium">시간표 격자로 자세히 보기</summary>
                <div className="px-3 pb-3" role="group" aria-label="시간표 격자">
                  <div className="grid grid-cols-[24px_repeat(7,minmax(0,1fr))]">
                    <div />
                    {DAY_LABELS.map((d) => (
                      <div key={d} className="py-1 text-center text-xs font-medium text-ink-2">
                        {d}
                      </div>
                    ))}
                    {Array.from({ length: SPAN * 2 }, (_, i) => (
                      <GridRow key={i} i={i} cells={days.map((d) => d.slots[i])} total={total} bests={days.map((d) => d.people)} />
                    ))}
                  </div>
                  <p className="m-0 mt-2 text-xs text-muted">진한 파랑은 전원 가능, 연한 파랑은 1명만 어려운 시간(또는 그 요일에서 가장 많은 인원이 가능한 시간)이에요.</p>
                </div>
              </details>
            </Card>
          </>
        )}

        <CustomPicks
          picks={custom}
          isTaken={(p) => options.some((o) => same(o, p))}
          canAddMore={options.length < MAX_OPTIONS}
          availableAt={(p) => (p.start >= WINDOW_START && p.start < WINDOW_END ? days[p.day].slots[(p.start - WINDOW_START) * 2] : undefined)}
          total={total}
          onAdd={(p) => setCustom((c) => [...c, p])}
          onRemove={(p) => setCustom((c) => c.filter((x) => !same(x, p)))}
          maxText={`후보는 최대 ${MAX_OPTIONS}개까지 만들 수 있어요.`}
        />
      </Body>
      <BottomActions>
        {hasVote && <p className="m-0 text-center text-sm text-muted">진행 중인 투표가 있어요</p>}
        <Button disabled={!canCreate} onClick={createVote}>
          이 시간들로 투표 올리기
        </Button>
      </BottomActions>
    </Screen>
  )
}

interface Cell {
  day: Day
  /** 30분 칸 번호 (WINDOW_START 부터) */
  slot: number
}

/** 막대 위 포인터 위치를 30분 칸 번호로 바꾼다. */
function slotAt(e: React.MouseEvent<HTMLDivElement>): number {
  const r = e.currentTarget.getBoundingClientRect()
  const slot = Math.floor(((e.clientX - r.left) / r.width) * SPAN * 2)
  return Math.min(SPAN * 2 - 1, Math.max(0, slot))
}

/** 고른 시간대에 누가 가능한지 보여주는 안내 */
function SlotDetail({ cell, members }: { cell: Cell | null; members: { free: string[]; busy: string[] } | null }) {
  return (
    <div aria-live="polite" className="min-h-[4.5rem] rounded-control border border-line bg-surface px-3 py-2 text-sm">
      {!cell || !members ? (
        <p className="m-0 text-muted">막대에 마우스를 올리거나 눌러서 그 시간에 누가 가능한지 확인해 보세요. 누르면 고정돼요.</p>
      ) : (
        <>
          <p className="m-0 font-bold">
            {DAY_LABELS[cell.day]} {formatHour(WINDOW_START + cell.slot / 2)} ~ {formatHour(WINDOW_START + (cell.slot + 1) / 2)} · {members.free.length}/
            {members.free.length + members.busy.length}명 가능
          </p>
          <p className="m-0 mt-1 text-ink-2">
            <span className="font-medium">가능</span> {members.free.length ? members.free.join(', ') : '없음'}
          </p>
          <p className="m-0 text-muted">
            <span className="font-medium">어려움</span> {members.busy.length ? members.busy.join(', ') : '없음'}
          </p>
        </>
      )}
    </div>
  )
}

function GridRow({ i, cells, total, bests }: { i: number; cells: number[]; total: number; bests: number[] }) {
  const t = WINDOW_START + i / 2
  return (
    <>
      <div aria-hidden="true" className="pr-1 pt-0.5 text-right text-[0.75rem] leading-none text-muted">
        {i % 2 === 0 ? t : ''}
      </div>
      {cells.map((count, d) => (
        <div
          key={d}
          title={`${DAY_LABELS[d]} ${formatHour(t)} ${count}명 가능`}
          className={cx(
            'h-4 border-l border-t border-line',
            i % 2 === 0 ? 'border-t-line-strong' : 'border-t-line',
            count === total ? 'bg-accent' : count > 0 && (count === bests[d] || (total > 1 && count === total - 1)) ? 'bg-accent-light' : 'bg-surface',
          )}
        />
      ))}
    </>
  )
}
