import { language, tr } from './i18n'
import { readItem, writeItem } from './storage'

export interface Profile {
  name: string
  avatar: string
}

export interface Member extends Profile {
  id: string
  /** Dernière ouverture de l'app, en millisecondes. */
  seen: number
}

/** Les personnes d'une liste partagée. */
export interface People {
  myId(): string | null
  /** `null` : les règles Firebase ne permettent pas encore de lire les profils. */
  subscribe(onChange: (members: Member[] | null) => void): () => void
  /** Crée ou met à jour ma fiche, et note que je viens d'ouvrir l'app. */
  join(profile: Profile): void
  remove(id: string): void
}

/** De quoi se répartir les produits, quand on est plusieurs sur la liste. */
export interface Team {
  me: string
  members: Member[]
}

/** Qui s'occupe d'un produit. Sans fiche lisible, on sait seulement que quelqu'un s'en charge. */
export function reservation({ me, members }: Team, id: string): { mine: boolean; name: string; avatar: string } | null {
  if (!id) return null
  const member = members.find((m) => m.id === id)
  return { mine: id === me, name: member?.name ?? tr.someone, avatar: member?.avatar ?? '🙂' }
}

export const AVATARS = ['🍓', '🥑', '🍋', '🥕', '🍇', '🍉', '🥐', '🧀', '🍄', '🌶️', '🍪', '🐙']

const PROFILE_KEY = 'courses.profile'
const ASKED_KEY = 'courses.profile.asked'

export function readProfile(): Profile | null {
  try {
    const saved = JSON.parse(readItem(PROFILE_KEY) ?? 'null')
    return saved?.name && saved?.avatar ? saved : null
  } catch {
    return null
  }
}

export const writeProfile = (profile: Profile) => writeItem(PROFILE_KEY, JSON.stringify(profile))

/** Le profil n'est demandé qu'une fois. Ensuite, il se crée depuis l'onglet Partage. */
export const profileAsked = () => readItem(ASKED_KEY) !== null
export const markProfileAsked = () => writeItem(ASKED_KEY, '1')

export function lastSeen(seen: number, now = Date.now()): string {
  const day = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  const days = Math.round((day(now) - day(seen)) / 86_400_000)
  if (days <= 0) return tr.today
  if (days === 1) return tr.yesterday
  if (days < 7) return tr.daysAgo(days)
  return tr.onDate(new Date(seen).toLocaleDateString(language, { day: 'numeric', month: 'long' }))
}
