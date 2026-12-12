import { formatHour } from '../../lib/format'
import { majority, singleTopOption, tally } from '../../lib/vote'
import { voteImage } from '../../lib/shareImage'
import { userName, type State } from '../../store'
import { useTeamContext } from '../../routes/hooks'
import { DAY_LABELS, type Team, type Vote, type VoteOption } from '../../types'

/** 팀 정보. 팀이 없거나 내가 팀원이 아니면 team 이 undefined 다. */
export function useMemberTeam() {
  const ctx = useTeamContext()
  const member = Boolean(ctx.team && ctx.me && ctx.team.memberIds.includes(ctx.me.id))
  return { ...ctx, team: member ? ctx.team : undefined }
}

/** "수 15:00 시작" */
export function optionLabel(o: Pick<VoteOption, 'day' | 'start'>): string {
  return `${DAY_LABELS[o.day]} ${formatHour(o.start)} 시작`
}

/** 투표 현황을 공유용 이미지로 만든다 (진행 중·마감 모두) */
export function makeVoteImage(s: State, team: Team, vote: Vote): Promise<Blob> {
  const counts = tally(vote)
  const teamSize = team.memberIds.length
  const need = majority(teamSize)
  const top = singleTopOption(vote)
  const topCount = Math.max(0, ...Object.values(counts))
  const note = vote.ended
    ? `투표가 끝났어요. 과반(${need}명)을 넘은 시간이 없어요.`
    : topCount >= need
      ? `과반(${need}명)을 넘은 시간이 있어요.`
      : `가능한 시간을 골라 주세요. 과반(${need}명)이 고르면 확정돼요.`
  return voteImage({
    team: team.name,
    title: vote.revote ? '재투표 현황' : '회의 시간 투표 현황',
    note,
    teamSize,
    need,
    options: vote.options.map((o) => ({
      label: optionLabel(o),
      count: counts[o.id],
      voters: Object.entries(vote.ballots)
        .filter(([, ids]) => ids.includes(o.id))
        .map(([uid]) => userName(s, uid)),
      best: o.id === top || (topCount >= need && counts[o.id] === topCount),
    })),
  })
}
