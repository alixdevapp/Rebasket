import { useState } from 'preact/hooks'
import { tr } from './i18n'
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
    <Sheet title={tr.myLists} onClose={props.onClose}>
      <ul class="lists">
        {props.lists.all.map((l) => (
          <li key={l.id}>
            <button aria-current={l.id === props.lists.currentId ? 'true' : undefined} onClick={() => props.onSelect(l.id)}>
              <span><b>{l.name}</b><small>{l.code ? tr.shared : tr.onlyHere}</small></span>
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
          {tr.newList}
          <input placeholder={tr.newListExample} maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <button class="primary" disabled={!name.trim()}>{tr.createList}</button>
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
        else setError(tr.badCode)
      }}
    >
      <label>
        {tr.gotInvitation}
        <input placeholder={tr.pasteInvitation} value={typed} onInput={(e) => setTyped(e.currentTarget.value)} />
      </label>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="quiet" disabled={!typed}>{tr.joinShort}</button>
    </form>
  )
}
