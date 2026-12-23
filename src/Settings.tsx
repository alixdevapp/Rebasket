import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { firebaseConfig } from './firebase-config'
import { chooseLanguage, language, LANGUAGES, sectionLabel, tr } from './i18n'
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
  onLanguage: () => void
  onUpdate: (update: Update) => void
  onSections: (sections: Section[]) => void
}) {
  return (
    <>
      <header class="title"><h1>{tr.sharingTitle}</h1></header>
      {props.people}
      {/* La clé remet à zéro les confirmations quand on change de liste. */}
      <Sharing key={`partage-${props.list.id}`} {...props} />
      <CurrentList key={`nom-${props.list.id}`} {...props} />
      <LanguageCard onChange={props.onLanguage} />
      <Sections sections={props.state.sections} products={props.state.products} onChange={props.onSections} />
      {isNative && <NotificationsCard />}
      {props.backup}
      {isNative && <VersionCard onFound={props.onUpdate} />}
    </>
  )
}

function LanguageCard({ onChange }: { onChange: () => void }) {
  return (
    <section class="card">
      <h2>{tr.language}</h2>
      <div class="filters" role="group" aria-label={tr.language}>
        {LANGUAGES.map(({ id, name }) => (
          <button key={id} lang={id} aria-pressed={id === language} onClick={() => { chooseLanguage(id); onChange() }}>{name}</button>
        ))}
      </div>
      <p class="hint">{tr.languageExplained}</p>
    </section>
  )
}

function CurrentList(props: { list: ListRef; canDelete: boolean; onRename: (name: string) => void; onDelete: () => void }) {
  const { list } = props
  const [deleting, setDeleting] = useState(false)
  return (
    <section class="card">
      <h2>{tr.thisList}</h2>
      <label>
        {tr.listName}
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
      <p class="hint">{tr.listNameHint}</p>
      {!list.code && props.canDelete && (deleting ? (
        <button class="danger" onClick={props.onDelete}>{tr.deleteListConfirm(list.name)}</button>
      ) : (
        <button class="quiet danger-text" onClick={() => setDeleting(true)}>{tr.deleteList}</button>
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
        <h2>{tr.tabSharing}</h2>
        <p>{tr.sharingDisabled}</p>
      </section>
    )
  }

  if (code) {
    const url = invitationUrl(code)
    const share = async () => {
      if (await shareInvitation(url)) return
      try {
        await navigator.clipboard.writeText(url)
        setNote(tr.linkCopied)
      } catch {
        setNote(tr.copyCode)
      }
    }
    return (
      <section class="card">
        <h2>{tr.sharedList}</h2>
        <p>{tr.sharedExplained}</p>
        <p class="code">{code.match(/.{5}/g)!.join('-')}</p>
        <button class="primary" onClick={share}>{tr.sendInvitation}</button>
        <p role="status" class="hint">{note}</p>
        {leaving ? (
          <button class="danger" onClick={onLeave}>{tr.leaveConfirm}</button>
        ) : (
          <button class="quiet" onClick={() => setLeaving(true)}>{tr.leave}</button>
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
      setNote(tr.shareFailed)
      setBusy(false)
    }
  }

  return (
    <section class="card">
      <h2>{tr.shareTitle}</h2>
      <p>{tr.shareExplained}</p>
      <button class="primary" disabled={busy} onClick={create}>{busy ? tr.sharingNow : tr.share}</button>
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
      <h2>{tr.sectionsTitle}</h2>
      <p>{tr.sectionsExplained}</p>
      <ul class="sections">
        {sections.map((s, i) => {
          const count = products.filter((p) => p.sectionId === s.id).length
          const label = sectionLabel(s)
          return (
            <li key={s.id}>
              <input
                aria-label={tr.sectionName(label)}
                value={label}
                maxLength={40}
                onChange={(e) => {
                  const value = e.currentTarget.value.trim()
                  if (value && value !== label) onChange(sections.map((x) => (x.id === s.id ? { ...x, name: value } : x)))
                  else e.currentTarget.value = label
                }}
              />
              <button class="icon" aria-label={tr.moveUp(label)} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
              <button class="icon" aria-label={tr.moveDown(label)} disabled={i === sections.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
              {/* Un rayon encore utilisé ne se supprime pas : on déplace d'abord ses produits. */}
              <button class="icon" aria-label={tr.deleteNamed(label)} disabled={count > 0} onClick={() => onChange(sections.filter((x) => x.id !== s.id))}><Icon name="close" /></button>
            </li>
          )
        })}
      </ul>
      <p class="hint">{tr.sectionInUse}</p>
      <form
        class="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          onChange([...sections, { id: randomId(8), name: name.trim() }])
          setName('')
        }}
      >
        <input aria-label={tr.newSection} placeholder={tr.newSection} maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        <button class="scan" disabled={!name.trim()}>{tr.add}</button>
      </form>
    </section>
  )
}
