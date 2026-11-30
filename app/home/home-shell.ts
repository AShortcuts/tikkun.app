import { mount, unmount } from 'svelte'
import type { AudioRecording } from '../audio/types.ts'
import type { LeiningInstance } from '../calendar-model/model-types.ts'
import type { ParshaPickerEntry } from '../components/parsha-picker-model.ts'
import type { MountScope } from '../lifecycle/mount.ts'
import type { ReaderBookmark } from '../reader/bookmarks.ts'
import type { Checkpoint } from '../reader/checkpoints.ts'
import HomeShellView from './HomeShell.svelte'

export type HomeTab = 'space' | 'library' | 'settings'

/** What the new screens need from the reader. Everything they show comes through here. */
export interface HomeShellHost {
  storage: Storage | null
  narratorId(): string
  /** The dated readings of the coming year, from the same calendar the Library uses. */
  leinings(): readonly LeiningInstance[]
  library(): { books: ParshaPickerEntry[][]; holidays: ParshaPickerEntry[]; megillot: ParshaPickerEntry[] }
  recordings(): AudioRecording[]
  bookmarks(): readonly ReaderBookmark[]
  navigate(hash: string): void
  openCheckpoint(checkpoint: Checkpoint): void
  openSettings(): void
  openMedia(): void
  openAbout(): void
  turnOffPreview(): void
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
