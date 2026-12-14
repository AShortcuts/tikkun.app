import { createMount, type MountScope } from '../lifecycle/mount.ts'
import { applyMySpacePreviewParameter, isMySpacePreviewOn, setMySpacePreview } from './home-access.ts'
import type { HomeShell, HomeShellHost } from './home-shell.ts'

export interface PreviewSwitch {
  enabled(): boolean
  change(on: boolean): Promise<boolean>
}

export function createPreviewController(
  scope: MountScope,
  view: Window,
  host: Omit<HomeShellHost, 'turnOffPreview'>,
  closeSettings: () => void,
  report: (message: string) => void,
  launchedWithoutReading: boolean
) {
  const mount = createMount()
  let release: (() => void) | undefined
  let shell: HomeShell | undefined
  let pending = false
  scope.own(() => release?.())

  async function enable(initial: boolean) {
    if (shell) return true
    const { createHomeShell } = await import('./home-shell.ts')
    if (scope.signal.aborted) return false
    release = mount(child => {
      const home = createHomeShell(child, view.document, {
        ...host,
        turnOffPreview: () => change(false),
      })
      if (!initial || launchedWithoutReading) home.open()
      shell = home
      child.own(() => { shell = undefined })
    })
    if (!initial) {
      setMySpacePreview(host.storage, true)
      closeSettings()
    }
    return true
  }

  async function change(on: boolean, initial = false) {
    if (pending || scope.signal.aborted) return false
    pending = true
    try {
      if (on) return await enable(initial)
      setMySpacePreview(host.storage, false)
      release?.()
      return true
    } catch (error) {
      if (on) release?.()
      console.error('Could not change the My Space preview', error)
      report('Could not change My Space. Try again or check your browser storage.')
      return false
    } finally {
      pending = false
    }
  }

  try {
    applyMySpacePreviewParameter(host.storage, view)
  } catch (error) {
    console.error('Could not apply the My Space preview link', error)
    report('Could not apply the My Space preview link.')
  }
  if (isMySpacePreviewOn(host.storage)) void change(true, true)

  return {
    enabled: () => !!shell,
    change,
    current: () => shell,
  }
}
