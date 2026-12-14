import { flushSync, mount, unmount } from 'svelte'
import { afterEach, expect, test, vi } from 'vitest'
import ServiceWorkerUpdate from './ServiceWorkerUpdate.svelte'
import { get } from 'svelte/store'
import {
  OPENING_HOLD_MS,
  releaseOpening,
  setOpeningCoversPage,
  setReaderIdleCheck,
  UPDATE_BREAK_MS,
  updatingBehindOpening,
} from '../../../app/updates/auto-update.ts'

let component: ReturnType<typeof mount> | null = null
let target: HTMLElement | null = null
let serviceWorkerDescriptor: PropertyDescriptor | undefined

afterEach(async () => {
  if (component) await unmount(component)
  component = null
  target?.remove()
  target = null
  vi.restoreAllMocks()
  vi.useRealTimers()
  setOpeningCoversPage(false)
  releaseOpening()

  if (serviceWorkerDescriptor) {
    Object.defineProperty(
      navigator,
      'serviceWorker',
      serviceWorkerDescriptor
    )
  } else {
    Reflect.deleteProperty(navigator, 'serviceWorker')
  }
  serviceWorkerDescriptor = undefined
})

test('replaces Apply with Cancel and suppresses reload after cancellation', async () => {
  simulateStandalone()
  const { waitingWorker, serviceWorker } = installWaitingWorker()
  mountUpdate()
  await eventually(() => target?.querySelector('.service-worker-update'))

  const status = required<HTMLElement>('.service-worker-update')
  const reload = required<HTMLButtonElement>('.service-worker-update-action')
  expect(status.getAttribute('aria-busy')).toBe('false')
  expect(reload.textContent).toBe('Apply')
  expect(getComputedStyle(reload).fontWeight).toBe('500')

  vi.useFakeTimers()
  reload.click()
  flushSync()

  expect(waitingWorker.postMessage).toHaveBeenCalledWith({
    type: 'SKIP_WAITING',
  })
  expect(status.getAttribute('aria-busy')).toBe('true')
  expect(status.textContent).toContain('Applying update…')
  expect(reload.textContent).toBe('Cancel')
  // Cancel only stops a pending reload, so it uses a faint tint of the prompt ink.
  const cancelStyle = getComputedStyle(reload)
  expect(cancelStyle.color).toBe(getComputedStyle(status).color)
  expect(cancelStyle.backgroundColor).toMatch(/ \/ 0\.1\)$/)
  expect(reload.disabled).toBe(false)
  expect(target?.querySelector('[aria-label="Dismiss update"]')).toBeNull()

  reload.click()
  flushSync()
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  await vi.advanceTimersByTimeAsync(10_000)
  flushSync()
  expect(status.getAttribute('aria-busy')).toBe('false')
  expect(status.textContent).toContain('Update available')
  expect(status.textContent).not.toContain('Update did not finish')
  expect(reload.textContent).toBe('Apply')
  expect(required<HTMLButtonElement>('[aria-label="Dismiss update"]').textContent).toContain('Later')
  expect(waitingWorker.postMessage).toHaveBeenCalledTimes(1)
})

test('installs a waiting update behind the opening doors without showing the prompt', async () => {
  const { waitingWorker } = installWaitingWorker()
  setOpeningCoversPage(true)
  mountUpdate()
  await vi.waitFor(() => expect(waitingWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' }))
  expect(target?.querySelector('.service-worker-update')).toBeNull()
  expect(get(updatingBehindOpening)).toBe(true)
})

test('offers the prompt instead of installing behind the doors while the Reader is busy', async () => {
  simulateStandalone()
  const stopIdleCheck = setReaderIdleCheck(() => false)
  setOpeningCoversPage(true)
  try {
    const { waitingWorker } = installWaitingWorker()
    mountUpdate()
    await eventually(() => target?.querySelector('.service-worker-update'))
    expect(waitingWorker.postMessage).not.toHaveBeenCalled()
  } finally {
    stopIdleCheck()
  }
})

test('keeps the opening doors closed while a release found at launch downloads, then lets them open', async () => {
  const { registration } = installWaitingWorker({ waiting: false })
  const installing = Object.assign(new EventTarget(), { state: 'installing' as ServiceWorkerState }) as unknown as ServiceWorker
  Object.assign(registration, { installing })
  setOpeningCoversPage(true)
  vi.useFakeTimers()
  mountUpdate()
  await vi.waitFor(() => expect(get(updatingBehindOpening)).toBe(true))
  await vi.advanceTimersByTimeAsync(OPENING_HOLD_MS)
  expect(get(updatingBehindOpening)).toBe(false)
})

test('offers a dismissed update again when the user returns after a break', async () => {
  simulateStandalone()
  const { waitingWorker } = installWaitingWorker()
  const returnAfterBreak = simulateVisibility()
  try {
    mountUpdate()
    await eventually(() => target?.querySelector('.service-worker-update'))
    required<HTMLButtonElement>('[aria-label="Dismiss update"]').click()
    flushSync()
    expect(target?.querySelector('.service-worker-update')).toBeNull()

    returnAfterBreak()
    flushSync()
    expect(required('.service-worker-update').textContent).toContain('Update available')
    expect(waitingWorker.postMessage).not.toHaveBeenCalled()
  } finally {
    Reflect.deleteProperty(document, 'visibilityState')
  }
})

test('a regular tab checks silently with an update waiting, including after a break', async () => {
  const { registration, waitingWorker } = installWaitingWorker()
  const returnAfterBreak = simulateVisibility()
  try {
    mountUpdate()
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalledOnce())
    expect(target?.querySelector('.service-worker-update')).toBeNull()

    returnAfterBreak()
    flushSync()
    expect(registration.update).toHaveBeenCalledTimes(2)
    expect(target?.querySelector('.service-worker-update')).toBeNull()
    expect(waitingWorker.postMessage).not.toHaveBeenCalled()
  } finally {
    Reflect.deleteProperty(document, 'visibilityState')
  }
})

function simulateStandalone() {
  const matchMedia = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation(query =>
    matchMedia(query === '(display-mode: standalone)' ? 'all' : query)
  )
}

function simulateVisibility() {
  let visibilityState: DocumentVisibilityState = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibilityState })
  return () => {
    const now = Date.now()
    visibilityState = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    vi.spyOn(Date, 'now').mockReturnValue(now + UPDATE_BREAK_MS)
    visibilityState = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
  }
}

test('removes obsolete local workers and app-shell caches without deleting Torah data', async () => {
  const unregisterFirst = vi.fn(async () => true)
  const unregisterSecond = vi.fn(async () => true)
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: null,
    getRegistrations: vi.fn(async () => [
      { unregister: unregisterFirst },
      { unregister: unregisterSecond },
    ]),
    register: vi.fn(),
  }) as unknown as ServiceWorkerContainer
  const cacheKeys = vi.fn(async () => [
    'tikkun-shell-old-build',
    'tikkun-torah',
    'unrelated-cache',
  ])
  const deleteCache = vi.fn(async () => true)
  const originalCaches = Object.getOwnPropertyDescriptor(window, 'caches')

  serviceWorkerDescriptor = Object.getOwnPropertyDescriptor(
    Navigator.prototype,
    'serviceWorker'
  )
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: serviceWorker,
  })
  Object.defineProperty(window, 'caches', {
    configurable: true,
    value: { keys: cacheKeys, delete: deleteCache },
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(null, { status: 404, headers: { 'content-type': 'text/html' } })
  )

  try {
    target = document.createElement('div')
    document.body.appendChild(target)
    component = mount(ServiceWorkerUpdate, { target })

    await vi.waitFor(() => expect(unregisterSecond).toHaveBeenCalledOnce())

    expect(unregisterFirst).toHaveBeenCalledOnce()
    expect(cacheKeys).toHaveBeenCalledOnce()
    expect(deleteCache).toHaveBeenCalledOnce()
    expect(deleteCache).toHaveBeenCalledWith('tikkun-shell-old-build')
    expect(deleteCache).not.toHaveBeenCalledWith('tikkun-torah')
    expect(deleteCache).not.toHaveBeenCalledWith('unrelated-cache')
    expect(serviceWorker.register).not.toHaveBeenCalled()
  } finally {
    if (originalCaches) {
      Object.defineProperty(window, 'caches', originalCaches)
    } else {
      Reflect.deleteProperty(window, 'caches')
    }
  }
})

async function eventually(read: () => Element | null | undefined) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const value = read()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  throw new Error('Timed out waiting for mounted update prompt')
}

function required<T extends Element>(selector: string): T {
  const element = target?.querySelector<T>(selector)
  if (!element) throw new Error(`Missing test element: ${selector}`)
  return element
}

function installWaitingWorker({ waiting = true } = {}) {
  const waitingWorker = Object.assign(new EventTarget(), {
    postMessage: vi.fn(),
    state: 'installed' as ServiceWorkerState,
  }) as unknown as ServiceWorker
  const registration = Object.assign(new EventTarget(), {
    waiting: waiting ? waitingWorker : null,
    installing: null,
    update: vi.fn(async () => {}),
  }) as unknown as ServiceWorkerRegistration
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: {} as ServiceWorker,
    getRegistrations: vi.fn(async () => [registration]),
    register: vi.fn(async () => registration),
  }) as unknown as ServiceWorkerContainer

  serviceWorkerDescriptor = Object.getOwnPropertyDescriptor(
    Navigator.prototype,
    'serviceWorker'
  )
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: serviceWorker,
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(null, {
      status: 200,
      headers: { 'content-type': 'text/javascript' },
    })
  )
  return { waitingWorker, registration, serviceWorker }
}

function mountUpdate() {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(ServiceWorkerUpdate, { target })
  flushSync()
}
