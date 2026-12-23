import type { Page } from '@playwright/test'

const simulated = new WeakMap<Page, Map<string, string>>()

/**
 * Fait croire à la page qu'elle tourne dans l'APK. Les préférences vivent hors de la page, comme celles
 * d'Android : elles survivent donc à l'effacement de `localStorage`.
 */
export async function pretendApk(page: Page, options: { version?: string; launchUrl?: string } = {}) {
  const known = simulated.get(page)
  const preferences = known ?? new Map<string, string>()
  simulated.set(page, preferences)
  if (!known) await page.exposeFunction('androidPreferences', (name: string, { key, value }: { key: string; value: string }) => {
    if (name === 'set') preferences.set(key, value)
    if (name === 'remove') preferences.delete(key)
    if (name === 'keys') return { keys: [...preferences.keys()] }
    return { value: preferences.get(key) ?? null }
  })
  await page.addInitScript(({ version, launchUrl }) => {
    const calls: unknown[] = []
    const method = (name: string) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })
    Object.assign(window, {
      calls,
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [
          { name: 'App', methods: ['addListener', 'removeListener', 'getInfo', 'getLaunchUrl'].map(method) },
          { name: 'Updater', methods: ['addListener', 'removeListener', 'install'].map(method) },
          { name: 'Watch', methods: ['update', 'status', 'setNotifications'].map(method) },
          { name: 'Preferences', methods: ['get', 'set', 'remove', 'keys'].map(method) },
        ],
        nativeCallback: async () => '1',
        nativePromise: async (plugin: string, name: string, args: any) => {
          if (plugin === 'Preferences') return (window as any).androidPreferences(name, args ?? {})
          calls.push([plugin, name, args])
          if (name === 'getLaunchUrl') return launchUrl ? { url: launchUrl } : undefined
          if (plugin === 'Watch') return { on: name === 'setNotifications' && args.on }
          return name === 'getInfo' ? { version } : {}
        },
      },
    })
  }, { version: '1.1.0', ...options })
  return preferences
}
