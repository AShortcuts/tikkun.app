import { mount, unmount } from 'svelte'
import type { AudioRecording } from '../audio/types.ts'
import type { ReaderViewport } from '../adaptive/reader-viewport.ts'
import type { ParshaPickerModel } from '../components/parsha-picker-model.ts'
import type { MountScope } from '../lifecycle/mount.ts'
import type { ReaderBookmark } from '../reader/bookmarks.ts'
import type { Checkpoint } from '../reader/checkpoints.ts'
import HomeShellView from './HomeShell.svelte'

export type HomeTab = 'space' | 'library' | 'settings'

/** What the new screens need from the reader. Everything they show comes through here. */
export interface HomeShellHost {
  storage: Storage | null
  narratorId(): string
  viewport: ReaderViewport
  schedule(): { model: ParshaPickerModel; israel: boolean }
  setIsrael(israel: boolean): void
  recordings(): AudioRecording[]
  bookmarks(): readonly ReaderBookmark[]
  navigate(hash: string): void
  openCheckpoint(checkpoint: Checkpoint): void
  openSettings(): void
  openMedia(): void
  openAbout(): void
  turnOffPreview(): Promise<boolean>
}

export interface HomeShell {
  open(tab?: HomeTab): void
  close(): void
  isOpen(): boolean
}

export function createHomeShell(scope: MountScope, document: Document, host: HomeShellHost): HomeShell {
  const view = mount(HomeShellView, { target: document.body, props: { host } })
  scope.own(() => { void unmount(view) })
  return { open: view.open, close: view.close, isOpen: view.isOpen }
}
