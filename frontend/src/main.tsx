import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { bootstrap } from './store'

// 서버가 있는지 확인하고 로그인 상태를 불러온다. 끝나기 전에는 App 이 "불러오는 중"을 보여준다.
void bootstrap()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// 앱처럼 설치해서 쓸 수 있게 서비스 워커를 등록한다. 개발 서버에서는 등록하지 않는다.
// 주소 앞에 /아이디/ 가 붙어도 되도록 상대 경로로 등록한다.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
