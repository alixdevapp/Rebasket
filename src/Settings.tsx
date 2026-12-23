import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { firebaseConfig } from './firebase-config'
import { randomId, type ListState, type Section } from './model'
import { invitationUrl, isNative, shareInvitation } from './native'
import { VersionCard } from './UpdateSheet'
import type { Update } from './updates'
import type { ListRef } from './lists'
import { JoinForm } from './ListsSheet'
import { NotificationsCard } from './NotificationsCard'
import { Icon } from './ui'

export function Settings(props: {
  state: ListState
  list: ListRef
  canDelete: boolean
  people: ComponentChildren
  backup: ComponentChildren
  onShared: (code: string) => void
  onLeave: () => void
  onInvitation: (code: string) => void
  onRename: (name: string) => void
  onDelete: () => void
  onUpdate: (update: Update) => void
  onSections: (sections: Section[]) => void
}) {
  return (
    <>
      <header class="title"><h1>Partage et rayons</h1></header>
      {props.people}
      {/* La clé remet à zéro les confirmations quand on change de liste. */}
      <Sharing key={`partage-${props.list.id}`} {...props} />
      <CurrentList key={`nom-${props.list.id}`} {...props} />
      <Sections sections={props.state.sections} products={props.state.products} onChange={props.onSections} />
      {isNative && <NotificationsCard />}
      {props.backup}
      {isNative && <VersionCard onFound={props.onUpdate} />}
    </>
  )
}

function CurrentList(props: { list: ListRef; canDelete: boolean; onRename: (name: string) => void; onDelete: () => void }) {
  const { list } = props
  const [deleting, setDeleting] = useState(false)
  return (
    <section class="card">
      <h2>Cette liste</h2>
      <label>
        Nom de la liste
        <input
          value={list.name}
          maxLength={40}
          onChange={(e) => {
            const name = e.currentTarget.value.trim()
            if (name) props.onRename(name)
            else e.currentTarget.value = list.name
          }}
        />
      </label>
      <p class="hint">Pour créer une autre liste ou en changer, touche le nom de la liste en haut de l’écran.</p>
      {!list.code && props.canDelete && (deleting ? (
        <button class="danger" onClick={props.onDelete}>Supprimer « {list.name} » et ses produits</button>
      ) : (
        <button class="quiet danger-text" onClick={() => setDeleting(true)}>Supprimer cette liste</button>
      ))}
    </section>
  )
}

function Sharing({ state, list, onShared, onLeave, onInvitation }: {
  state: ListState
  list: ListRef
  onShared: (code: string) => void
  onLeave: () => void
  onInvitation: (code: string) => void
}) {
  const { code } = list
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [leaving, setLeaving] = useState(false)

  if (!firebaseConfig) {
    return (
      <section class="card">
        <h2>Partage</h2>
        <p>La liste est gardée sur ce téléphone. Le partage à deux n’est pas encore activé dans cette version de l’app.</p>
      </section>
    )
  }

  if (code) {
    const url = invitationUrl(code)
    const share = async () => {
      if (await shareInvitation(url)) return
      try {
        await navigator.clipboard.writeText(url)
        setNote('Lien copié')
      } catch {
        setNote('Copie le code ci-dessus et envoie-le.')
      }
    }
    return (
      <section class="card">
        <h2>Liste partagée</h2>
        <p>Toute personne qui a ce lien peut voir et modifier la liste. Ne l’envoie qu’à ta moitié.</p>
        <p class="code">{code.match(/.{5}/g)!.join('-')}</p>
        <button class="primary" onClick={share}>Envoyer l’invitation</button>
        <p role="status" class="hint">{note}</p>
        {leaving ? (
          <button class="danger" onClick={onLeave}>Quitter sur ce téléphone seulement</button>
        ) : (
          <button class="quiet" onClick={() => setLeaving(true)}>Quitter la liste partagée</button>
        )}
      </section>
    )
  }

  const create = async () => {
    setBusy(true)
    setNote('')
    try {
      const { createSharedList } = await import('./cloud')
      onShared(await createSharedList(state, list.name))
    } catch (e) {
      console.error(e)
      setNote('La liste n’a pas pu être mise en ligne. Vérifie la connexion et réessaie.')
      setBusy(false)
    }
  }

  return (
    <section class="card">
      <h2>Partager à deux</h2>
      <p>L’un de vous crée la liste partagée, puis envoie l’invitation à l’autre.</p>
      <button class="primary" disabled={busy} onClick={create}>{busy ? 'Mise en ligne…' : 'Créer la liste partagée'}</button>
      {note && <p class="error" role="alert">{note}</p>}
      <JoinForm onInvitation={onInvitation} />
    </section>
  )
}

function Sections({ sections, products, onChange }: { sections: Section[]; products: ListState['products']; onChange: (s: Section[]) => void }) {
  const [name, setName] = useState('')
  const move = (i: number, by: number) => {
    const next = [...sections]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    onChange(next)
  }
  return (
    <section class="card">
      <h2>Rayons</h2>
      <p>Mets-les dans l’ordre de ton magasin, la liste suivra.</p>
      <ul class="sections">
        {sections.map((s, i) => {
          const count = products.filter((p) => p.sectionId === s.id).length
          return (
            <li key={s.id}>
              <input
                aria-label={`Nom du rayon ${s.name}`}
                value={s.name}
                maxLength={40}
                onChange={(e) => {
                  const value = e.currentTarget.value.trim()
                  if (value) onChange(sections.map((x) => (x.id === s.id ? { ...x, name: value } : x)))
                  else e.currentTarget.value = s.name
                }}
              />
              <button class="icon" aria-label={`Monter ${s.name}`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
              <button class="icon" aria-label={`Descendre ${s.name}`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
              {/* Un rayon encore utilisé ne se supprime pas : on déplace d'abord ses produits. */}
              <button class="icon" aria-label={`Supprimer ${s.name}`} disabled={count > 0} onClick={() => onChange(sections.filter((x) => x.id !== s.id))}><Icon name="close" /></button>
            </li>
          )
        })}
      </ul>
      <p class="hint">Un rayon qui contient des produits ne peut pas être supprimé.</p>
      <form
        class="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          onChange([...sections, { id: randomId(8), name: name.trim() }])
          setName('')
        }}
      >
        <input aria-label="Nouveau rayon" placeholder="Nouveau rayon" maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        <button class="scan" disabled={!name.trim()}>Ajouter</button>
      </form>
    </section>
  )
}
