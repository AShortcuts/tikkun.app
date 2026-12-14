import { readStorageItem, removeStorageItem, writeStorageItem } from '../persistence/persisted-state.ts'

/**
 * My Space and its new navigation are being built behind this switch. It is off for everyone and
 * saved per device, so the app people use stays as it is until the new screens are ready.
 */
export const MY_SPACE_PREVIEW_KEY = 'tikkun.my-space-preview'

export function isMySpacePreviewOn(storage: Storage | null) {
  try {
    return readStorageItem(storage, MY_SPACE_PREVIEW_KEY) === '1'
  } catch (error) {
    console.error('Could not read the My Space preview switch', error)
    return false
  }
}

export function setMySpacePreview(storage: Storage | null, on: boolean) {
  if (on) writeStorageItem(storage, MY_SPACE_PREVIEW_KEY, '1')
  else removeStorageItem(storage, MY_SPACE_PREVIEW_KEY)
}

/** Opening the reader with ?preview-my-space=on or =off in the address sets the switch on this device. */
export function applyMySpacePreviewParameter(storage: Storage | null, view: Window) {
  const url = new URL(view.location.href)
  const value = url.searchParams.get('preview-my-space')
  if (value !== 'on' && value !== 'off') return
  setMySpacePreview(storage, value === 'on')
  // A preview link sets the initial preference. Reloading must respect later changes in Settings.
  url.searchParams.delete('preview-my-space')
  view.history.replaceState(view.history.state, '', url.href)
}
