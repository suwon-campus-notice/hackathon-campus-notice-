import { useEffect, useState } from 'react'
import { Button } from '../ui'

interface ShareButtonProps {
  /** 공유할 이미지를 만든다 (누를 때 한 번 실행) */
  make: () => Promise<Blob>
  /** 파일 이름(확장자 제외)과 공유 창 제목 */
  name: string
  label?: string
}

/**
 * 이미지 공유 버튼. 이미지는 메모리에서만 만들고 어디에도 저장하지 않는다 (파일·다운로드·저장소 없음).
 * 1) 폰·일부 PC 브라우저의 공유 창(Web Share)에 이미지를 바로 넘긴다 → 카톡·메신저를 고르면 끝.
 * 2) 공유 창이 없으면(대부분의 PC) 이미지를 클립보드에 바로 복사한다 → 카톡 창에서 붙여넣기(Ctrl+V).
 *    복사된 이미지는 클립보드에만 있고 파일로 남지 않는다. 미리보기는 닫으면 메모리에서 지운다.
 */
export function ShareButton({ make, name, label = '이미지로 공유' }: ShareButtonProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ blob: Blob; url: string; copied: boolean } | null>(null)

  // 미리보기가 닫히거나 화면이 사라지면 이미지 주소를 바로 폐기한다
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview.url)), [preview])

  async function copyToClipboard(blob: Blob): Promise<boolean> {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      return true
    } catch {
      return false
    }
  }

  async function onClick() {
    setBusy(true)
    setError('')
    try {
      const blob = await make()
      const file = new File([blob], `${name}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: name })
          return
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') return // 사용자가 공유 창을 닫음
          // 그 밖의 실패는 아래 클립보드 복사로 넘어간다
        }
      }
      const copied = await copyToClipboard(blob)
      setPreview({ blob, url: URL.createObjectURL(blob), copied })
    } catch {
      setError('이미지를 만들지 못했어요. 다시 눌러 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function retryCopy() {
    if (!preview) return
    const copied = await copyToClipboard(preview.blob)
    setPreview({ ...preview, copied })
  }

  return (
    <>
      <Button variant="secondary" onClick={onClick} disabled={busy}>
        {busy ? '이미지 만드는 중…' : label}
      </Button>
      {error && (
        <p role="alert" className="m-0 text-center text-sm text-danger">
          {error}
        </p>
      )}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="공유 이미지"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="flex max-h-full w-full max-w-(--app-w) flex-col gap-3 overflow-hidden rounded-card border border-line bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="m-0 text-base font-bold">{preview.copied ? '복사했어요!' : '이미지가 준비됐어요'}</p>
            <p className="m-0 text-sm text-ink-2" aria-live="polite">
              {preview.copied
                ? '카톡·메신저 대화창에 붙여넣기(Ctrl+V)하면 바로 보내져요. 파일은 어디에도 저장되지 않아요.'
                : '이 브라우저는 자동 복사를 막아요. 아래 복사 버튼을 눌러 주세요.'}
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-control border border-line">
              <img src={preview.url} alt={`${name} 공유 이미지`} draggable={false} className="block w-full" />
            </div>
            <Button onClick={retryCopy}>{preview.copied ? '다시 복사' : '복사'}</Button>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              닫기
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
