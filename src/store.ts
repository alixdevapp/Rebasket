import { completeProduct, emptyState, type ListState, type Product, type Section } from './model'
import type { People } from './people'
import { readItem, removeItem, writeItem } from './storage'

export interface Store {
  subscribe(onChange: (state: ListState) => void, onError: (message: string) => void): () => void
  save(products: Product[]): void
  remove(id: string): void
  setSections(sections: Section[]): void
  /** Absent quand la liste n'est pas partagée. */
  people?: People
}

const DATA_KEY = 'courses.data'
const CODE_KEY = 'courses.code'

export function readLocal(): ListState {
  try {
    const raw = readItem(DATA_KEY)
    if (!raw) return emptyState()
    const saved: ListState = { ...emptyState(), ...JSON.parse(raw) }
    return { ...saved, products: saved.products.map(completeProduct) }
  } catch {
    return emptyState()
  }
}

/** La liste d'un seul téléphone, gardée dans le navigateur. */
export class LocalStore implements Store {
  private state = readLocal()
  private notify: (state: ListState) => void = () => {}

  subscribe(onChange: (state: ListState) => void) {
    this.notify = onChange
    onChange(this.state)
    return () => {
      this.notify = () => {}
    }
  }

  save(products: Product[]) {
    const changed = new Map(products.map((p) => [p.id, p]))
    const kept = this.state.products.map((p) => changed.get(p.id) ?? p)
    const ids = new Set(kept.map((p) => p.id))
    this.update({ products: [...kept, ...products.filter((p) => !ids.has(p.id))] })
  }

  remove(id: string) {
    this.update({ products: this.state.products.filter((p) => p.id !== id) })
  }

  setSections(sections: Section[]) {
    this.update({ sections })
  }

  private update(change: Partial<ListState>) {
    this.state = { ...this.state, ...change }
    writeItem(DATA_KEY, JSON.stringify(this.state))
    this.notify(this.state)
  }
}

export const readCode = () => readItem(CODE_KEY)
export const writeCode = (code: string | null) =>
  code ? writeItem(CODE_KEY, code) : removeItem(CODE_KEY)

/** Accepte le code seul, le code avec ses tirets, ou le lien d'invitation complet. */
export function parseCode(input: string): string | null {
  const code = (input.split('rejoindre=').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^[a-z0-9]{20}$/.test(code) ? code : null
}
