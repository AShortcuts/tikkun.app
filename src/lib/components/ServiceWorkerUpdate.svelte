<script lang="ts">
  import { base } from '$app/paths'
  import { onMount } from 'svelte'
  import { isNativeApp } from '../../../app/platform/native.ts'
  import {
    holdOpeningForUpdate,
    markOpeningContinues,
    OPENING_HOLD_MS,
    releaseOpening,
    watchReturnAfterBreak,
  } from '../../../app/updates/auto-update.ts'
  import UpdatePrompt from './UpdatePrompt.svelte'

  let visible = $state(false)
  let waitingWorker: ServiceWorker | null = null
  let registration: ServiceWorkerRegistration | null = null
  let reloadingForUpdate = $state(false)
  // Set while an update installs behind the Reader's closed opening doors, without the prompt.
  let behindOpening = false
  let updateError = $state<string | null>(null)
  let activationTimer: number | null = null
  const activationTimeoutMs = 10_000
  let preview = $state(false)
  let previewComplete = $state(false)

  function offerUpdate() {
    // Regular tabs leave the release waiting for the next opening or browser activation.
    visible = window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator && navigator.standalone === true)
  }

  function clearActivationTimer() {
    if (activationTimer !== null) window.clearTimeout(activationTimer)
    activationTimer = null
  }

  function markUpdateFailed() {
    clearActivationTimer()
    reloadingForUpdate = false
    if (behindOpening) {
      // A failed automatic update must never block the Reader.
      behindOpening = false
      releaseOpening()
      offerUpdate()
      return
    }
    updateError = 'Update did not finish. Reload the page to try again.'
  }

  function cancelUpdate() {
    clearActivationTimer()
    reloadingForUpdate = false
    updateError = null
  }

  function applyUpdate() {
    if (preview) {
      if (reloadingForUpdate) return
      if (previewComplete) {
        previewComplete = false
        return
      }
      reloadingForUpdate = true
      activationTimer = window.setTimeout(() => {
        activationTimer = null
        reloadingForUpdate = false
        previewComplete = true
      }, 1200)
      return
    }
    if (!waitingWorker || reloadingForUpdate) return
    updateError = null
    activateWaitingWorker()
  }

  function activateWaitingWorker() {
    if (!waitingWorker) return
    // Activation cannot be undone; a later Apply can still reload into that worker.
    if (waitingWorker.state === 'activated' || navigator.serviceWorker.controller === waitingWorker) {
      finishUpdate()
      return
    }
    reloadingForUpdate = true
    try {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
      activationTimer = window.setTimeout(markUpdateFailed, activationTimeoutMs)
    } catch {
      markUpdateFailed()
    }
  }

  function reloadPage() {
    window.location.reload()
  }

  function finishUpdate() {
    if (behindOpening) markOpeningContinues()
    reloadPage()
  }

  onMount(() => {
    // Local UI demonstration only: never touch workers, downloads, or navigation.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview-update') === '1') {
      preview = true
      visible = true
      return clearActivationTimer
    }
    if (isNativeApp()) return
    if (!('serviceWorker' in navigator)) return

    const listeners = new AbortController()
    const stopWatchingReturns = watchReturnAfterBreak(window, () => {
      // Check in both modes. Only the Home Screen app repeats the offer after Later.
      if (waitingWorker && !behindOpening) offerUpdate()
      registration?.update().catch((error) => {
        console.error('Failed to check for an application update', error)
      })
    })
    listeners.signal.addEventListener('abort', stopWatchingReturns)
    const workerUrl = `${base}/service-worker.js`
    const scope = `${base}/`
    const isLocalDevelopment = [
      'localhost',
      '127.0.0.1',
      '[::1]',
    ].includes(window.location.hostname)

    const showUpdate = (worker: ServiceWorker) => {
      waitingWorker = worker
      updateError = null
      worker.addEventListener(
        'statechange',
        () => {
          if (worker.state === 'redundant' && reloadingForUpdate) {
            markUpdateFailed()
          }
        },
        { signal: listeners.signal }
      )
      if (reloadingForUpdate) return
      // A release that is ready while the opening doors are still closed installs behind them.
      if (holdOpeningForUpdate()) {
        behindOpening = true
        activateWaitingWorker()
        return
      }
      releaseOpening()
      offerUpdate()
    }

    const watchInstallingWorker = (worker: ServiceWorker | null) => {
      if (!worker) return
      // A release found at launch often finishes downloading behind the closed opening doors.
      if (navigator.serviceWorker.controller && holdOpeningForUpdate()) {
        window.setTimeout(() => { if (!behindOpening) releaseOpening() }, OPENING_HOLD_MS)
      }
      worker.addEventListener(
        'statechange',
        () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdate(worker)
          }
        },
        { signal: listeners.signal }
      )
    }

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        if (reloadingForUpdate) {
          clearActivationTimer()
          finishUpdate()
        }
      },
      { signal: listeners.signal }
    )

    const removeDevelopmentWorker = async () => {
      const hadController = Boolean(navigator.serviceWorker.controller)
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((registration) => registration.unregister()))

      if ('caches' in window) {
        const cacheNames = await window.caches.keys()
        await Promise.all(
          cacheNames
            .filter((name) => name.startsWith('tikkun-shell-'))
            .map((name) => window.caches.delete(name))
        )
      }

      if (hadController) window.location.reload()
    }

    const prepare = async () => {
      try {
        const response = await fetch(workerUrl, {
          cache: 'no-store',
          method: 'HEAD',
          signal: listeners.signal,
        })
        const contentType = response.headers.get('content-type') ?? ''
        const hasProductionWorker =
          response.ok && /(?:java|ecma)script/i.test(contentType)
        if (!hasProductionWorker) {
          if (isLocalDevelopment) await removeDevelopmentWorker()
          return
        }

        registration = await navigator.serviceWorker.register(workerUrl, {
          scope,
        })
        const activeRegistration = registration
        if (activeRegistration.waiting) showUpdate(activeRegistration.waiting)
        watchInstallingWorker(activeRegistration.installing)
        activeRegistration.addEventListener(
          'updatefound',
          () => watchInstallingWorker(activeRegistration.installing),
          { signal: listeners.signal }
        )

        if (navigator.serviceWorker.controller) await activeRegistration.update()
      } catch (error) {
        if (listeners.signal.aborted) return
        console.error('Failed to prepare the application service worker', error)
      }
    }

    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
      void removeDevelopmentWorker().catch((error) => {
        console.error('Failed to clear the development service worker', error)
      })
      return () => {
        clearActivationTimer()
        listeners.abort()
      }
    }

    void prepare()
    return () => {
      clearActivationTimer()
      listeners.abort()
    }
  })
</script>

<svelte:head>
  {#if preview}
    <title>Update prompt demo | Tikkun Reader</title>
  {/if}
</svelte:head>

{#if visible}
  <UpdatePrompt
    message={reloadingForUpdate ? 'Applying update…' : previewComplete ? 'Demo complete. Nothing was updated.' : updateError ?? 'Update available'}
    applying={reloadingForUpdate}
    error={Boolean(updateError)}
    label={preview ? 'Web update demo. No changes applied.' : undefined}
    actionLabel={reloadingForUpdate ? 'Cancel' : previewComplete ? 'Show again' : updateError ? 'Reload page' : 'Apply'}
    onaction={reloadingForUpdate ? cancelUpdate : updateError ? reloadPage : applyUpdate}
    ondismiss={() => (visible = false)}
  />
{/if}
