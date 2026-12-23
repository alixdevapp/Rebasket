import { Preferences } from '@capacitor/preferences'
import { isNative } from './native'

/**
 * Les données de ce téléphone. Dans l'APK, Android peut arrêter l'app avant que le navigateur interne
 * ait écrit `localStorage` sur le disque : chaque valeur est donc aussi confiée aux préférences
 * d'Android, qui font foi au démarrage suivant.
 */
const PREFIX = 'courses.'
const MOVED_KEY = 'rebasket.moved'

const localKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX))
const warn = (error: unknown) => console.warn('Préférences Android indisponibles', error)

/** À attendre avant d'afficher l'app. */
export async function loadStorage(): Promise<void> {
  if (!isNative) return
  try {
    if ((await Preferences.get({ key: MOVED_KEY })).value) {
      const keys = (await Preferences.keys()).keys.filter((key) => key.startsWith(PREFIX))
      const saved = await Promise.all(keys.map(async (key) => [key, (await Preferences.get({ key })).value] as const))
      for (const key of localKeys()) if (!keys.includes(key)) localStorage.removeItem(key)
      for (const [key, value] of saved) if (value !== null) localStorage.setItem(key, value)
    } else {
      // Premier démarrage après la mise à jour : on reprend ce que l'ancienne version avait gardé.
      for (const key of localKeys()) await Preferences.set({ key, value: localStorage.getItem(key)! })
      await Preferences.set({ key: MOVED_KEY, value: '1' })
    }
  } catch (error) {
    warn(error)
  }
}

export const readItem = (key: string) => localStorage.getItem(key)

export function writeItem(key: string, value: string) {
  localStorage.setItem(key, value)
  if (isNative) Preferences.set({ key, value }).catch(warn)
}

export function removeItem(key: string) {
  localStorage.removeItem(key)
  if (isNative) Preferences.remove({ key }).catch(warn)
}
