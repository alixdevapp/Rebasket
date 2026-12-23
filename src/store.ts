import { completeProduct, emptyState, type ListState, type Product, type Section } from './model'
import type { People } from './people'
import { readItem, writeItem } from './storage'

export interface Store {
  subscribe(onChange: (state: ListState) => void, onError: (message: string) => void): () => void
  save(products: Product[]): void
  remove(ids: string[]): void
  setSections(sections: Section[]): void
  /** Absent quand la liste n'est pas partagée : son nom n'est alors que sur ce téléphone. */
  rename?(name: string): void
  /** Absent quand la liste n'est pas partagée. */
  people?: People
}

/** Les produits gardés sur ce téléphone sous cette clé. */
export function readLocal(key: string): ListState {
  try {
    const raw = readItem(key)
    if (!raw) return emptyState()
    const saved: ListState = { ...emptyState(), ...JSON.parse(raw) }
    return { ...saved, products: saved.products.map(completeProduct) }
  } catch {
    return emptyState()
  }
}

export const writeLocal = (key: string, state: ListState) => writeItem(key, JSON.stringify(state))

/** Une liste d'un seul téléphone, gardée dans le navigateur. */
export class LocalStore implements Store {
  private state: ListState
  private notify: (state: ListState) => void = () => {}
  private onError: (message: string) => void = () => {}

  constructor(private key: string) {
    this.state = readLocal(key)
  }

  subscribe(onChange: (state: ListState) => void, onError: (message: string) => void) {
    this.notify = onChange
    this.onError = onError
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

  remove(ids: string[]) {
    const removed = new Set(ids)
    this.update({ products: this.state.products.filter((p) => !removed.has(p.id)) })
  }

  setSections(sections: Section[]) {
    this.update({ sections })
  }

  private update(change: Partial<ListState>) {
    const next = { ...this.state, ...change }
    try {
      writeLocal(this.key, next)
    } catch {
      return this.onError('Ce téléphone n’a plus de place pour la liste. Retire quelques photos de produits.')
    }
    this.state = next
    this.notify(this.state)
  }
}

/** Accepte le code seul, le code avec ses tirets, ou le lien d'invitation complet. */
export function parseCode(input: string): string | null {
  const code = (input.split('rejoindre=').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^[a-z0-9]{20}$/.test(code) ? code : null
}
