import { formatHour, timetableEndHour } from './format'
import { DAY_LABELS, type Day, type TimetableEntry } from '../types'

/**
 * 공유용 이미지 그리기 (캔버스). 화면을 캡처하지 않고 같은 내용을 따로 그려서
 * 카톡·메신저에서 보기 좋은 세로 카드 한 장으로 만든다.
 * 색은 앱 디자인(흰 바탕 + 파랑 하나)과 같다.
 */

const C = {
  ground: '#fafbfc',
  surface: '#ffffff',
  line: '#e3e7ed',
  lineStrong: '#c9d1dc',
  soft: '#eef0f4',
  busy: '#d9dee6',
  ink: '#1b2430',
  ink2: '#3a4452',
  muted: '#5b6675',
  accent: '#2f5fd0',
  accentSoft: '#e8eefb',
  accentLight: '#a9beeb',
}
const FONT = "'Noto Sans KR', system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
/** 그림 폭(논리 픽셀). 실제 이미지는 SCALE 배로 그려 선명하게 한다. */
const W = 390
const SCALE = 3
const PAD = 20

type Ctx = CanvasRenderingContext2D

function font(ctx: Ctx, size: number, weight: 400 | 500 | 700 = 400) {
  ctx.font = `${weight} ${size}px ${FONT}`
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** 폭 안에 들어가게 글자를 줄여서 자른다 */
function fit(ctx: Ctx, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
  return `${t}…`
}

/** 폭에 맞춰 줄바꿈한 줄 목록 */
function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const out: string[] = []
  let line = ''
  for (const ch of text) {
    if (line && ctx.measureText(line + ch).width > maxW) {
      out.push(line)
      line = ch.trim() === '' ? '' : ch
    } else line += ch
  }
  if (line) out.push(line)
  return out
}

/** 높이를 미리 알아야 캔버스를 만들 수 있어서, 같은 그리기 함수를 두 번(재기·그리기) 돌린다. */
async function render(draw: (ctx: Ctx, y0: number, paint: boolean) => number): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`400 14px ${FONT}`), document.fonts.load(`700 14px ${FONT}`)])
  } catch {
    // 글꼴을 못 불러와도 기본 글꼴로 그린다
  }
  const probe = document.createElement('canvas').getContext('2d')!
  const H = Math.ceil(draw(probe, 0, false))
  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = C.ground
  ctx.fillRect(0, 0, W, H)
  draw(ctx, 0, true)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지를 만들지 못했어요.'))), 'image/png'),
  )
}

/** 맨 위 머리글: 파란 막대 + 제목 + 작은 설명. 다 그린 뒤의 y 를 돌려준다. */
function header(ctx: Ctx, title: string, sub: string, paint: boolean): number {
  let y = PAD
  if (paint) {
    ctx.fillStyle = C.accent
    roundRect(ctx, PAD, y, 36, 5, 2.5)
    ctx.fill()
  }
  y += 22
  font(ctx, 22, 700)
  if (paint) {
    ctx.fillStyle = C.ink
    ctx.textBaseline = 'top'
    ctx.fillText(fit(ctx, title, W - PAD * 2), PAD, y)
  }
  y += 32
  font(ctx, 14)
  if (paint) {
    ctx.fillStyle = C.muted
    ctx.fillText(fit(ctx, sub, W - PAD * 2), PAD, y)
  }
  return y + 28
}

function footer(ctx: Ctx, y: number, paint: boolean): number {
  font(ctx, 12)
  if (paint) {
    ctx.fillStyle = C.muted
    ctx.textBaseline = 'top'
    ctx.textAlign = 'right'
    ctx.fillText('Coetus · 팀플 일정 조율', W - PAD, y)
    ctx.textAlign = 'left'
  }
  return y + 16 + PAD
}

/** 내 시간표 이미지 */
export function timetableImage(name: string, entries: TimetableEntry[]): Promise<Blob> {
  const start = 9
  const end = timetableEndHour(entries.map((e) => e.end))
  const slots = (end - start) * 2
  const labelW = 30
  const gridX = PAD + labelW
  const colW = (W - PAD - gridX) / 7
  const headH = 26
  const rowH = 14
  return render((ctx, _y0, paint) => {
    let y = header(ctx, `${name}의 시간표`, '회색은 수업·바쁜 시간, 빗금은 활동 불가예요', paint)
    const top = y + headH
    const gridH = slots * rowH
    if (paint) {
      ctx.textBaseline = 'middle'
      font(ctx, 13, 500)
      ctx.fillStyle = C.ink2
      ctx.textAlign = 'center'
      DAY_LABELS.forEach((d, i) => ctx.fillText(d, gridX + colW * (i + 0.5), y + headH / 2))
      ctx.textAlign = 'left'
      // 바탕·가로줄
      ctx.fillStyle = C.surface
      ctx.fillRect(gridX, top, colW * 7, gridH)
      for (let i = 0; i <= slots; i++) {
        ctx.strokeStyle = i % 2 === 0 ? C.lineStrong : C.line
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(gridX, top + i * rowH)
        ctx.lineTo(gridX + colW * 7, top + i * rowH)
        ctx.stroke()
      }
      for (let i = 0; i <= 7; i++) {
        ctx.strokeStyle = C.line
        ctx.beginPath()
        ctx.moveTo(gridX + i * colW, top)
        ctx.lineTo(gridX + i * colW, top + gridH)
        ctx.stroke()
      }
      // 시각 글자
      font(ctx, 11)
      ctx.fillStyle = C.muted
      ctx.textAlign = 'right'
      for (let h = start; h < end; h += 1) ctx.fillText(String(h), gridX - 5, top + (h - start) * 2 * rowH + 7)
      ctx.textAlign = 'left'
      // 일정 칸
      for (const e of entries) {
        const s = Math.max(e.start, start)
        const t = Math.min(e.end, end)
        if (t <= s) continue
        const x = gridX + e.day * colW + 1
        const ey = top + (s - start) * 2 * rowH + 1
        const h = (t - s) * 2 * rowH - 2
        ctx.save()
        roundRect(ctx, x, ey, colW - 2, h, 3)
        ctx.clip()
        ctx.fillStyle = C.busy
        ctx.fillRect(x, ey, colW - 2, h)
        if (e.kind === 'blocked') {
          ctx.strokeStyle = C.muted
          ctx.lineWidth = 1
          for (let k = -h; k < colW; k += 6) {
            ctx.beginPath()
            ctx.moveTo(x + k, ey + h)
            ctx.lineTo(x + k + h, ey)
            ctx.stroke()
          }
        }
        ctx.restore()
      }
      ctx.strokeStyle = C.lineStrong
      ctx.lineWidth = 1
      roundRect(ctx, gridX, top, colW * 7, gridH, 4)
      ctx.stroke()
    }
    y = top + gridH + 14
    return footer(ctx, y, paint)
  })
}

export interface VoteImageOption {
  label: string
  count: number
  voters: string[]
  /** 확정·최다 표시 */
  best?: boolean
}

/** 투표 결과 이미지 */
export function voteImage(opts: {
  team: string
  title: string
  note: string
  options: VoteImageOption[]
  teamSize: number
  need: number
}): Promise<Blob> {
  const { team, title, note, options, teamSize, need } = opts
  return render((ctx, _y0, paint) => {
    let y = header(ctx, title, team, paint)
    font(ctx, 14, 500)
    if (paint) {
      ctx.fillStyle = C.ink2
      ctx.textBaseline = 'top'
    }
    const noteLines = wrap(ctx, note, W - PAD * 2)
    for (const l of noteLines) {
      if (paint) ctx.fillText(l, PAD, y)
      y += 21
    }
    y += 8
    const cardW = W - PAD * 2
    for (const o of options) {
      font(ctx, 12)
      const voters = o.voters.length ? o.voters.join(' · ') : '아직 없어요'
      const vLines = wrap(ctx, voters, cardW - 32).slice(0, 3)
      const cardH = 16 + 26 + 12 + 8 + 10 + vLines.length * 18 + 14
      if (paint) {
        ctx.fillStyle = o.best ? C.accentSoft : C.surface
        roundRect(ctx, PAD, y, cardW, cardH, 14)
        ctx.fill()
        ctx.strokeStyle = o.best ? C.accent : C.line
        ctx.lineWidth = o.best ? 1.5 : 1
        ctx.stroke()
        // 제목·표 수
        ctx.textBaseline = 'middle'
        font(ctx, 17, 700)
        ctx.fillStyle = o.best ? C.accent : C.ink
        ctx.fillText(fit(ctx, o.label, cardW - 90), PAD + 16, y + 16 + 13)
        font(ctx, 14, 500)
        ctx.fillStyle = C.ink2
        ctx.textAlign = 'right'
        ctx.fillText(`${o.count}명`, PAD + cardW - 16, y + 16 + 13)
        ctx.textAlign = 'left'
        // 막대 + 과반선
        const bx = PAD + 16
        const bw = cardW - 32
        const by = y + 16 + 26 + 12
        ctx.fillStyle = C.soft
        roundRect(ctx, bx, by, bw, 8, 4)
        ctx.fill()
        const fill = Math.min(1, o.count / Math.max(1, teamSize)) * bw
        if (fill > 0) {
          ctx.fillStyle = o.best ? C.accent : C.accentLight
          roundRect(ctx, bx, by, Math.max(8, fill), 8, 4)
          ctx.fill()
        }
        ctx.fillStyle = C.ink
        ctx.fillRect(bx + (need / Math.max(1, teamSize)) * bw - 1, by - 4, 2, 16)
        // 투표한 사람
        ctx.textBaseline = 'top'
        font(ctx, 12)
        ctx.fillStyle = C.muted
        vLines.forEach((l, i) => ctx.fillText(l, bx, by + 8 + 10 + i * 18))
        ctx.textAlign = 'right'
        ctx.fillText(`과반 ${need}명`, PAD + cardW - 16, by + 8 + 10)
        ctx.textAlign = 'left'
      }
      y += cardH + 10
    }
    return footer(ctx, y + 4, paint)
  })
}

/** 확정된 회의 시간 이미지 */
export function meetingImage(team: string, day: Day, start: number, votes: number, teamSize: number): Promise<Blob> {
  return render((ctx, _y0, paint) => {
    const y = header(ctx, '회의 시간이 정해졌어요', team, paint)
    const h = 130
    if (paint) {
      ctx.fillStyle = C.accent
      roundRect(ctx, PAD, y, W - PAD * 2, h, 16)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.textBaseline = 'top'
      font(ctx, 14)
      ctx.fillText('확정된 회의 시간', PAD + 20, y + 20)
      font(ctx, 30, 700)
      ctx.fillText(`${DAY_LABELS[day]}요일 ${formatHour(start)} 시작`, PAD + 20, y + 50)
      font(ctx, 14)
      ctx.fillText(`${teamSize}명 중 ${votes}명이 선택했어요`, PAD + 20, y + 96)
    }
    return footer(ctx, y + h + 16, paint)
  })
}
