import { registerPlugin } from '@capacitor/core'
import { firebaseConfig } from './firebase-config'
import { language } from './i18n'
import { currentList, type Lists } from './lists'
import { groupBySection, type ListState } from './model'
import { isNative } from './native'

interface WatchPlugin {
  update(snapshot: object): Promise<void>
  status(): Promise<{ on: boolean }>
  setNotifications(options: { on: boolean }): Promise<{ on: boolean }>
}

const Watch = registerPlugin<WatchPlugin>('Watch')

/** Ce que le widget et les notifications d'Android ont besoin de savoir quand l'app est fermée. */
export function snapshotFor(lists: Lists, state: ListState, me: string | null) {
  const { name, code } = currentList(lists)
  return {
    apiKey: firebaseConfig?.apiKey ?? '',
    projectId: firebaseConfig?.projectId ?? '',
    me: me ?? '',
    language,
    shared: lists.all.filter((l) => l.code).map((l) => ({ code: l.code, name: l.name })),
    current: {
      name,
      code: code ?? '',
      sections: state.sections.map((s) => s.id),
      items: groupBySection(state.products.filter((p) => p.inList && !p.checked), state.sections)
        .flatMap((group) => group.products)
        .map(({ id, name, qty, sectionId }) => ({ id, name, qty, sectionId })),
    },
  }
}

/** En arrière-plan, l'app peut encore recevoir des ajouts que personne n'a vus : on ne les note pas comme vus. */
export function updateWatch(lists: Lists, state: ListState, me: string | null) {
  if (!isNative || document.visibilityState !== 'visible') return
  Watch.update(snapshotFor(lists, state, me)).catch((error) => console.warn('Widget indisponible', error))
}

export const notificationsOn = async () => (await Watch.status()).on

/** Demande l'accord d'Android si besoin. Renvoie l'état obtenu. */
export const setNotifications = async (on: boolean) => (await Watch.setNotifications({ on })).on
