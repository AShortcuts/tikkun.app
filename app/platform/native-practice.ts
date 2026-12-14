import { registerPlugin } from '@capacitor/core'
import { isNativeApp } from './native.ts'
import type { LastReadingInput } from '../reading/last-reading.ts'
import { webDeviceFacts, type DeviceFacts, type DeviceKind } from '../analytics/context.ts'

type PracticeUpdate = { israel?: boolean; allReadings?: boolean; reading?: LastReadingInput }
interface PracticePlugin {
  update(options: PracticeUpdate): Promise<void>
  deviceInfo(): Promise<{ device: DeviceKind; os: number; appVersion: string }>
}
let plugin: PracticePlugin | undefined

export function publishNativePractice(options: PracticeUpdate) {
  if (!isNativeApp()) return
  plugin ??= registerPlugin<PracticePlugin>('TikkunPractice')
  void plugin.update(options).catch(error => console.error('Could not update the Home Screen widget', error))
}

/** Device type from the operating system, so an iPad reports as an iPad and an iPad app on a Mac as a computer. */
export async function nativeDeviceFacts(): Promise<DeviceFacts> {
  plugin ??= registerPlugin<PracticePlugin>('TikkunPractice')
  try {
    const info = await plugin.deviceInfo()
    return { device: info.device, os: info.os, app_version: info.appVersion }
  } catch (error) {
    // App Store builds before deviceInfo existed: use the WebView identity and the app plugin's version.
    if ((error as { code?: string } | null)?.code !== 'UNIMPLEMENTED') throw error
    const { App } = await import('@capacitor/app')
    return webDeviceFacts(navigator.userAgent, (await App.getInfo()).version)
  }
}
