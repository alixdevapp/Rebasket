import { useEffect, useState } from 'preact/hooks'
import { Sheet } from './ui'
import { findUpdate, installedVersion, installUpdate, postpone, type Update } from './updates'

export function UpdateSheet({ update, onClose }: { update: Update; onClose: () => void }) {
  const [percent, setPercent] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  const install = async () => {
    setFailed(false)
    setPercent(0)
    await installUpdate(update, setPercent).catch(() => setFailed(true))
    setPercent(null)
  }

  return (
    <Sheet title={`Rebasket ${update.version} est disponible`} onClose={onClose}>
      {update.notes && <p class="notes">{update.notes}</p>}
      <p>Votre liste, vos notes et vos réglages restent en place.</p>
      {failed && (
        <p class="error" role="alert">
          Le téléchargement a échoué. Réessaie, ou <a href={update.url} target="_blank" rel="noreferrer">télécharge le fichier dans Chrome</a>.
        </p>
      )}
      <button class="primary" disabled={percent !== null} onClick={install}>
        {percent === null ? 'Mettre à jour' : `Téléchargement… ${percent} %`}
      </button>
      <button class="quiet" onClick={() => { postpone(update); onClose() }}>Plus tard</button>
    </Sheet>
  )
}

/** Dans l'onglet Partage : la version installée, et la recherche à la demande. */
export function VersionCard({ onFound }: { onFound: (update: Update) => void }) {
  const [version, setVersion] = useState('')
  const [status, setStatus] = useState<'idle' | 'busy' | 'current' | 'failed'>('idle')
  useEffect(() => void installedVersion().then(setVersion), [])

  const check = async () => {
    setStatus('busy')
    try {
      const update = await findUpdate()
      setStatus(update ? 'idle' : 'current')
      if (update) onFound(update)
    } catch {
      setStatus('failed')
    }
  }

  return (
    <section class="card">
      <h2>Version {version}</h2>
      <p role="status">
        {status === 'current' && 'Tu as la dernière version.'}
        {status === 'failed' && 'Le site ne répond pas. Vérifie la connexion et réessaie.'}
        {(status === 'idle' || status === 'busy') && 'L’app cherche les mises à jour à chaque démarrage.'}
      </p>
      <button class="quiet" disabled={status === 'busy'} onClick={check}>
        {status === 'busy' ? 'Recherche…' : 'Chercher une mise à jour'}
      </button>
    </section>
  )
}
