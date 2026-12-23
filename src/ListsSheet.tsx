import { useState } from 'preact/hooks'
import type { Lists } from './lists'
import { parseCode } from './store'
import { Icon, Sheet } from './ui'

/** Passer d'une liste à l'autre, en créer une, ou en rejoindre une. */
export function ListsSheet(props: {
  lists: Lists
  onSelect: (id: string) => void
  onCreate: (name: string) => void
  onInvitation: (code: string) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  return (
    <Sheet title="Mes listes" onClose={props.onClose}>
      <ul class="lists">
        {props.lists.all.map((l) => (
          <li key={l.id}>
            <button aria-current={l.id === props.lists.currentId ? 'true' : undefined} onClick={() => props.onSelect(l.id)}>
              <span><b>{l.name}</b><small>{l.code ? 'Partagée' : 'Seulement sur ce téléphone'}</small></span>
              {l.id === props.lists.currentId && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) props.onCreate(name.trim())
        }}
      >
        <label>
          Nouvelle liste
          <input placeholder="Bricolage, Vacances…" maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <button class="primary" disabled={!name.trim()}>Créer la liste</button>
      </form>
      <JoinForm onInvitation={props.onInvitation} />
    </Sheet>
  )
}

export function JoinForm({ onInvitation }: { onInvitation: (code: string) => void }) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const code = parseCode(typed)
        if (code) onInvitation(code)
        else setError('Ce code n’est pas complet. Il compte 20 lettres et chiffres.')
      }}
    >
      <label>
        J’ai reçu une invitation
        <input placeholder="Colle le lien ou le code" value={typed} onInput={(e) => setTyped(e.currentTarget.value)} />
      </label>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="quiet" disabled={!typed}>Rejoindre</button>
    </form>
  )
}
