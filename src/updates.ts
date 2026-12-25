import { App } from '@capacitor/app'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { language, type Language } from './i18n'
import { readItem, writeItem } from './storage'

/** Le dossier `telechargement` du dépôt, publié avec le site par GitHub Pages. */
const DOWNLOADS = 'https://alixdevapp.github.io/Rebasket/telechargement/'
const RESUME_EVERY = 10 * 60 * 1000
const LATER_FOR = 24 * 60 * 60 * 1000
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
  /** En français, seule langue connue des versions d'avant la 1.9. */
  notes: string
  translations?: Partial<Record<Language, string>>
}

export function updateFrom(latest: Latest, installed: string): Update | null {
  if (!isNewer(latest.version, installed)) return null
  return { version: latest.version, url: DOWNLOADS + encodeURIComponent(latest.apk), notes: latest.translations?.[language] ?? latest.notes }
}

export const installedVersion = async () => (await App.getInfo()).version

/** Demande au site la dernière version publiée. `null` : l'app est à jour. */
export async function findUpdate(): Promise<Update | null> {
  const response = await fetch(`${DOWNLOADS}version.json`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`Mise à jour : ${response.status}`)
  const update = updateFrom(await response.json(), await installedVersion())
  writeItem(CHECKED_KEY, String(Date.now()))
  return update
}

/**
 * Recherche automatique : toujours au démarrage, et au plus toutes les dix minutes quand l'app revient
 * au premier plan. Sans réseau, rien ne s'affiche.
 */
export async function findUpdateQuietly(when: 'start' | 'resume'): Promise<Update | null> {
  if (when === 'resume' && Date.now() - Number(readItem(CHECKED_KEY)) < RESUME_EVERY) return null
  const update = await findUpdate().catch(() => null)
  return update && !isPostponed(update) ? update : null
}

/** « Plus tard » : cette version est proposée de nouveau le lendemain. */
export const postpone = (update: Update) =>
  writeItem(LATER_KEY, JSON.stringify({ version: update.version, until: Date.now() + LATER_FOR }))

function isPostponed(update: Update): boolean {
  try {
    const later = JSON.parse(readItem(LATER_KEY) ?? 'null')
    return later?.version === update.version && Date.now() < later.until
  } catch {
    return false // Écrit par une version d'avant la 1.3.1.
  }
}

export async function installUpdate(update: Update, onPercent: (percent: number) => void): Promise<void> {
  const listener = await Updater.addListener('progress', ({ percent }) => onPercent(percent))
  try {
    await Updater.install({ url: update.url })
  } finally {
    listener.remove()
  }
}
