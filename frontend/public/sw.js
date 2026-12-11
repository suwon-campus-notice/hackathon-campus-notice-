// Coetus 서비스 워커.
// - 화면 파일(JS/CSS/아이콘)은 캐시해서 빨리 열리게 한다.
// - 서버 데이터(api/...)는 절대 캐시하지 않는다. 투표·일정이 오래된 채로 보이면 안 된다.
// - 오프라인이면 옛 화면 대신 안내 문구를 보여준다. (연결이 없는데 가짜 데이터가 보이는 것을 막는다.)
// 화면 파일을 크게 바꿔 캐시를 비워야 할 때만 CACHE 의 숫자를 올린다.
const CACHE = 'coetus-v1'

const OFFLINE_HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Coetus</title>
<style>body{font-family:system-ui,sans-serif;background:#fafbfc;color:#1b2430;display:grid;place-items:center;min-height:100dvh;margin:0;padding:24px;text-align:center}
p{color:#5b6675;line-height:1.6}</style></head><body><div><h1>인터넷에 연결되어 있지 않아요</h1>
<p>연결을 확인한 뒤 앱을 다시 열어 주세요.</p></div></body></html>`

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.includes('/api/')) return // 서버 데이터는 건드리지 않는다

  // 화면 이동: 항상 서버에서 받고, 실패하면 안내 문구
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(
        () => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      ),
    )
    return
  }

  // 그 밖의 파일: 캐시를 먼저 보여주고 뒤에서 새로 받아 둔다
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone())
          return res
        })
        .catch(() => cached)
      return cached || fresh
    }),
  )
})
