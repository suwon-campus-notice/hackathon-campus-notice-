import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Screen } from '../../components/layout'
import { Button, TextField } from '../../components/ui'
import { auth } from '../../store'

const linkClass = 'inline-flex min-h-11 items-center px-2 text-sm text-ink-2'

const GUIDE_STEPS = [
  ['회원가입', '아이디와 비밀번호를 만들어요.'],
  ['시간표 입력', '내 수업 시간을 입력해요. 비는 시간이 팀 일정 계산에 쓰여요.'],
  ['팀 만들기·참여', '팀장이 팀을 만들고 초대 링크를 보내면, 팀원은 링크로 들어와요.'],
  ['겹치는 시간 확인', '팀원 모두가 비는 시간이 한눈에 보여요.'],
  ['투표로 회의 시간 정하기', '팀장이 후보를 올리고 팀원이 투표해요. 과반이 되면 자동으로 확정돼요.'],
  ['할 일 관리', '팀장이 목표와 할 일을 나누고, 팀원은 끝나면 완료를 요청해요.'],
]

function GuidePanel() {
  return (
    <section aria-label="사용 방법" className="rounded-card border border-line bg-surface p-4">
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {GUIDE_STEPS.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden
              className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink"
            >
              {i + 1}
            </span>
            <div className="flex flex-col gap-0.5">
              <strong className="text-sm font-bold text-ink">{title}</strong>
              <span className="text-[13px] leading-relaxed text-muted">{text}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-4 border-t border-line pt-3 text-[13px] leading-relaxed text-muted">
        <strong className="font-bold text-ink-2">앱처럼 쓰기</strong> 안드로이드는 크롬 메뉴에서 &quot;홈 화면에 추가&quot;, 아이폰은 사파리 공유 버튼에서
        &quot;홈 화면에 추가&quot;를 누르세요.
      </p>
    </section>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [failed, setFailed] = useState(false)

  const [busy, setBusy] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const result = await auth.login(loginId.trim(), password)
    setBusy(false)
    if (result === 'ok') navigate('/teams')
    // 'error' 는 화면 위 안내(서버 연결 오류 등)로 따로 알린다
    else if (result === 'wrong') setFailed(true)
  }

  // 어느 쪽이 틀렸는지 알려 주지 않도록 두 칸 모두 같은 상태로 표시한다
  const errorProps = failed ? { 'aria-invalid': true, className: 'border-2 border-danger' } : {}

  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center gap-10 px-6 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[3rem] font-bold tracking-tight text-accent">Coetus</h1>
          <p className="m-0 text-[1.25rem] text-muted">팀플 시간을 한곳에서 맞춰요.</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <TextField
            label="아이디"
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            {...errorProps}
          />
          <TextField
            label="비밀번호"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            {...errorProps}
          />
          {failed && (
            <p role="alert" className="m-0 text-[0.95rem] font-medium text-danger">
              아이디 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.
            </p>
          )}
          <Button type="submit" disabled={busy}>
            로그인
          </Button>
        </form>

        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <Link to="/find-id" className={linkClass}>
              아이디 찾기
            </Link>
            <span aria-hidden className="text-line-strong">
              |
            </span>
            <Link to="/find-password" className={linkClass}>
              비밀번호 찾기
            </Link>
          </div>
          <p className="m-0 flex items-center gap-1 text-sm text-muted">
            아직 계정이 없나요?
            <Link to="/signup" className="inline-flex min-h-11 items-center px-1 font-bold text-accent">
              회원가입
            </Link>
          </p>
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            aria-controls="login-guide"
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-control border-0 bg-transparent px-3 text-sm font-medium text-accent"
          >
            사용 방법 {guideOpen ? '접기 ▲' : '보기 ▼'}
          </button>
        </div>
        {guideOpen && (
          <div id="login-guide" className="-mt-6">
            <GuidePanel />
          </div>
        )}
      </div>
    </Screen>
  )
}
