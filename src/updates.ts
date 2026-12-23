import { App } from '@capacitor/app'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/** Le dossier `telechargement` du dépôt, publié avec le site par GitHub Pages. */
const DOWNLOADS = 'https://cramy25.github.io/Rebasket/telechargement/'
const CHECK_EVERY = 6 * 60 * 60 * 1000
const CHECKED_KEY = 'courses.update.checked'
const LATER_KEY = 'courses.update.later'

export interface Update {
  version: string
  url: string
  notes: string
}

interface UpdaterPlugin {
  install(options: { url: string }): Promise<void>
  addListener(event: 'progress', listener: (data: { percent: number }) => void): Promise<PluginListenerHandle>
}

const Updater = registerPlugin<UpdaterPlugin>('Updater')

/** Compare « 1.10.0 » et « 1.9 » comme des numéros de version, pas comme du texte. */
export function isNewer(candidate: string, installed: string): boolean {
  const parse = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0)
  const a = parse(candidate)
  const b = parse(installed)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

interface Latest {
  version: string
  apk: string
  notes: string
}

export function updateFrom(latest: Latest, installed: string): Update | null {
  if (!isNewer(latest.version, installed)) return null
  return { version: latest.version, url: DOWNLOADS + encodeURIComponent(latest.apk), notes: latest.notes }
}

export const installedVersion = async () => (await App.getInfo()).version

/** Demande au site la dernière version publiée. `null` : l'app est à jour. */
export async function findUpdate(): Promise<Update | null> {
  const response = await fetch(`${DOWNLOADS}version.json`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`Mise à jour : ${response.status}`)
  const update = updateFrom(await response.json(), await installedVersion())
  localStorage.setItem(CHECKED_KEY, String(Date.now()))
  return update
}

/** À l'ouverture : pas plus d'une recherche toutes les six heures, et rien de visible sans réseau. */
export async function findUpdateQuietly(): Promise<Update | null> {
  if (Date.now() - Number(localStorage.getItem(CHECKED_KEY)) < CHECK_EVERY) return null
  const update = await findUpdate().catch(() => null)
  return update && localStorage.getItem(LATER_KEY) !== update.version ? update : null
}

/** « Plus tard » : cette version n'est plus proposée à l'ouverture, seulement dans l'onglet Partage. */
export const postpone = (update: Update) => localStorage.setItem(LATER_KEY, update.version)

export async function installUpdate(update: Update, onPercent: (percent: number) => void): Promise<void> {
  const listener = await Updater.addListener('progress', ({ percent }) => onPercent(percent))
  try {
    await Updater.install({ url: update.url })
  } finally {
    listener.remove()
  }
}
