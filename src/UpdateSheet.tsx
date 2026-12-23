import { useEffect, useState } from 'preact/hooks'
import { tr } from './i18n'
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
    <Sheet title={tr.updateAvailable(update.version)} onClose={onClose}>
      {update.notes && <p class="notes">{update.notes}</p>}
      <p>{tr.updateKeeps}</p>
      {failed && (
        <p class="error" role="alert">
          {tr.updateFailed} <a href={update.url} target="_blank" rel="noreferrer">{tr.updateFile}</a>.
        </p>
      )}
      <button class="primary" disabled={percent !== null} onClick={install}>
        {percent === null ? tr.update : tr.downloading(percent)}
      </button>
      <button class="quiet" onClick={() => { postpone(update); onClose() }}>{tr.later}</button>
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
      <h2>{tr.version(version)}</h2>
      <p role="status">
        {status === 'current' && tr.upToDate}
        {status === 'failed' && tr.siteDown}
        {(status === 'idle' || status === 'busy') && tr.updateHint}
      </p>
      <button class="quiet" disabled={status === 'busy'} onClick={check}>
        {status === 'busy' ? tr.searching : tr.findUpdate}
      </button>
    </section>
  )
}
