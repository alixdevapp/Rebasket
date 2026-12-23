import type { Section, SectionId } from '../model'
import { readItem, writeItem } from '../storage'
import { en } from './en'
import { fr, type Texts } from './fr'
import { pl } from './pl'

const TEXTS = { fr, en, pl }
export type Language = keyof typeof TEXTS

export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'fr', name: 'Français' },
  { id: 'en', name: 'English' },
  { id: 'pl', name: 'Polski' },
]

const LANGUAGE_KEY = 'courses.language'

/** Les textes de la langue en cours. À lire au moment d'afficher : garder un texte de côté le figerait. */
export let tr: Texts = fr
export let language: Language = 'fr'

const isLanguage = (value: string | null): value is Language => value !== null && Object.hasOwn(TEXTS, value)

/** La première langue du téléphone que l'app connaît, sinon l'anglais. */
export const preferredLanguage = (wanted: readonly string[]): Language =>
  wanted.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLanguage) ?? 'en'

export function setLanguage(next: Language) {
  language = next
  tr = TEXTS[next]
}

/** À appeler avant d'afficher l'app. */
export function loadLanguage() {
  const saved = readItem(LANGUAGE_KEY)
  setLanguage(isLanguage(saved) ? saved : preferredLanguage(navigator.languages))
  document.documentElement.lang = language
}

export function chooseLanguage(next: Language) {
  writeItem(LANGUAGE_KEY, next)
  setLanguage(next)
  document.documentElement.lang = next
}

/**
 * Un rayon d'origine s'affiche dans la langue de chaque téléphone, même sur une liste commune.
 * Dès que quelqu'un le renomme, son nom est le même pour tous.
 */
export function sectionLabel({ id, name }: Section): string {
  const original = Object.values(TEXTS).some((texts) => texts.sections[id as SectionId] === name)
  return original ? tr.sections[id as SectionId] : name
}
