// Runs inside each demo phone. Reports what the page shows and performs the demo's actions.
(() => {
  if (window.parent === window) return
  const send = (type, detail = null) => parent.postMessage({ demo: true, type, detail }, '*')
  const reloads = Number(sessionStorage.getItem('demo-loads') ?? 0) + 1
  sessionStorage.setItem('demo-loads', String(reloads))
  send('loaded', { hash: location.hash, loads: reloads })

  const post = ServiceWorker.prototype.postMessage
  ServiceWorker.prototype.postMessage = function (message, ...rest) {
    if (message?.type === 'SKIP_WAITING') send('applying')
    return post.call(this, message, ...rest)
  }
  let prompt = null
  new MutationObserver(() => {
    const text = document.querySelector('.service-worker-update')?.textContent?.replace(/\s+/g, ' ').trim() ?? null
    if (text !== prompt) {
      prompt = text
      send('prompt', text)
    }
  }).observe(document, { subtree: true, childList: true, characterData: true })
  setInterval(async () => {
    const registration = await navigator.serviceWorker?.getRegistration()
    send('worker', { waiting: Boolean(registration?.waiting), controlled: Boolean(navigator.serviceWorker?.controller) })
  }, 400)

  const aliyahTwo = { noach: '#/torah/parsha/noach/1-7-1/aliyah/2', vayera: '#/torah/parsha/vayera/1-18-15/aliyah/2' }
  addEventListener('message', async (event) => {
    const command = event.data?.demoCommand
    if (!command) return
    if (command === 'publish') {
      await fetch('/__demo/publish', { method: 'POST' })
      const registration = await navigator.serviceWorker.getRegistration()
      await registration?.update()
    } else if (command === 'break') {
      let state = 'hidden'
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
      const realNow = Date.now.bind(Date)
      Date.now = () => realNow() + 31 * 60_000
      state = 'visible'
      document.dispatchEvent(new Event('visibilitychange'))
    } else if (command === 'reading') {
      location.hash = location.hash.includes('vayera') ? '#/torah/parsha/noach' : '#/torah/parsha/vayera'
    } else if (command === 'aliyah') {
      location.hash = location.hash.includes('vayera') ? aliyahTwo.vayera : aliyahTwo.noach
    } else if (command === 'reset') {
      for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister()
      for (const name of await caches.keys()) await caches.delete(name)
      sessionStorage.clear()
      location.reload()
    }
  })
})()
