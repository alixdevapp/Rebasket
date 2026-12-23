import { useState } from 'preact/hooks'
import { tr } from './i18n'
import { AVATARS, lastSeen, type Member, type Profile } from './people'
import { Icon, Sheet } from './ui'

export function ProfileSheet(props: { profile: Profile | null; onSave: (profile: Profile) => void; onClose: () => void }) {
  const [name, setName] = useState(props.profile?.name ?? '')
  const [avatar, setAvatar] = useState(props.profile?.avatar ?? AVATARS[0])

  return (
    <Sheet title={props.profile ? tr.yourProfile : tr.whoAreYou} onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) props.onSave({ name: name.trim(), avatar })
        }}
      >
        <p>{tr.profileExplained}</p>
        <label>
          {tr.firstName}
          <input required maxLength={30} autocomplete="given-name" value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <fieldset class="avatars">
          <legend>{tr.avatar}</legend>
          {AVATARS.map((a) => (
            <button type="button" key={a} class="avatar" aria-label={`${tr.avatar} ${a}`} aria-pressed={avatar === a} onClick={() => setAvatar(a)}>{a}</button>
          ))}
        </fieldset>
        <button class="primary" type="submit" disabled={!name.trim()}>{tr.save}</button>
      </form>
    </Sheet>
  )
}

/** Mon profil, et les autres personnes quand la liste est partagée. */
export function PeopleCard(props: {
  profile: Profile | null
  shared: boolean
  myId: string | null
  members: Member[] | null
  onEdit: () => void
  onRemove: (id: string) => void
}) {
  const { profile, members } = props
  const [removing, setRemoving] = useState<string | null>(null)
  const others = (members ?? []).filter((m) => m.id !== props.myId).sort((a, b) => b.seen - a.seen)

  return (
    <section class="card">
      <h2>{tr.whoShares}</h2>
      <ul class="people">
        <li>
          <span class="avatar">{profile?.avatar ?? '🙂'}</span>
          <span class="who"><b>{profile ? tr.isYou(profile.name) : tr.you}</b>{!profile && <small>{tr.noProfile}</small>}</span>
          <button class="chip" onClick={props.onEdit}>{profile ? tr.edit : tr.create}</button>
        </li>
        {others.map((m) => (
          <li key={m.id}>
            <span class="avatar">{m.avatar}</span>
            <span class="who"><b>{m.name}</b><small>{lastSeen(m.seen)}</small></span>
            {removing === m.id ? (
              <button class="chip danger-text" onClick={() => { props.onRemove(m.id); setRemoving(null) }}>{tr.remove}</button>
            ) : (
              <button class="icon" aria-label={tr.removePerson(m.name)} onClick={() => setRemoving(m.id)}><Icon name="close" /></button>
            )}
          </li>
        ))}
      </ul>
      {removing && <p class="hint">{tr.removePersonHint}</p>}
      {!props.shared && (
        <p class="hint">{tr.peopleUnshared}</p>
      )}
      {props.shared && members === null && (
        <p class="error">{tr.peopleNeedRules}</p>
      )}
      {props.shared && members !== null && others.length === 0 && (
        <p class="hint">{tr.nobodyElse}</p>
      )}
    </section>
  )
}
