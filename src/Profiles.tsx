import { useState } from 'preact/hooks'
import { AVATARS, lastSeen, type Member, type Profile } from './people'
import { Icon, Sheet } from './ui'

export function ProfileSheet(props: { profile: Profile | null; onSave: (profile: Profile) => void; onClose: () => void }) {
  const [name, setName] = useState(props.profile?.name ?? '')
  const [avatar, setAvatar] = useState(props.profile?.avatar ?? AVATARS[0])

  return (
    <Sheet title={props.profile ? 'Ton profil' : 'Qui es-tu ?'} onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) props.onSave({ name: name.trim(), avatar })
        }}
      >
        <p>Les personnes de ta liste partagée verront ton prénom et ton avatar.</p>
        <label>
          Prénom
          <input required maxLength={30} autocomplete="given-name" value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <fieldset class="avatars">
          <legend>Avatar</legend>
          {AVATARS.map((a) => (
            <button type="button" key={a} class="avatar" aria-label={`Avatar ${a}`} aria-pressed={avatar === a} onClick={() => setAvatar(a)}>{a}</button>
          ))}
        </fieldset>
        <button class="primary" type="submit" disabled={!name.trim()}>Enregistrer</button>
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
      <h2>Qui partage cette liste</h2>
      <ul class="people">
        <li>
          <span class="avatar">{profile?.avatar ?? '🙂'}</span>
          <span class="who"><b>{profile ? `${profile.name} (toi)` : 'Toi'}</b>{!profile && <small>Pas encore de profil</small>}</span>
          <button class="chip" onClick={props.onEdit}>{profile ? 'Modifier' : 'Créer'}</button>
        </li>
        {others.map((m) => (
          <li key={m.id}>
            <span class="avatar">{m.avatar}</span>
            <span class="who"><b>{m.name}</b><small>{lastSeen(m.seen)}</small></span>
            {removing === m.id ? (
              <button class="chip danger-text" onClick={() => { props.onRemove(m.id); setRemoving(null) }}>Retirer</button>
            ) : (
              <button class="icon" aria-label={`Retirer ${m.name}`} onClick={() => setRemoving(m.id)}><Icon name="close" /></button>
            )}
          </li>
        ))}
      </ul>
      {removing && <p class="hint">Sa fiche disparaît d’ici, mais son téléphone garde l’accès à la liste.</p>}
      {!props.shared && (
        <p class="hint">Cette liste est seulement sur ce téléphone. Les autres personnes s’afficheront ici dès que tu auras créé ou rejoint une liste partagée, juste en dessous.</p>
      )}
      {props.shared && members === null && (
        <p class="error">Pour voir les autres personnes, il faut d’abord mettre à jour les règles Firebase.</p>
      )}
      {props.shared && members !== null && others.length === 0 && (
        <p class="hint">Personne d’autre pour l’instant. Chaque personne apparaît ici après avoir créé son profil dans l’app.</p>
      )}
    </section>
  )
}
