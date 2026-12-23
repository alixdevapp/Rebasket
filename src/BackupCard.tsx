import { useState } from 'preact/hooks'
import { backupName, backupText, parseBackup, type SavedList } from './backup'
import { saveFile } from './native'

/** Enregistrer toutes les listes dans un fichier, et les reprendre depuis ce fichier. */
export function BackupCard(props: { collect: () => Promise<SavedList[]>; onRestore: (lists: SavedList[]) => void }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null)

  const save = async () => {
    setBusy(true)
    setNote(null)
    try {
      if (await saveFile(backupName(), backupText(await props.collect()))) setNote({ text: 'Sauvegarde enregistrée.' })
    } catch (error) {
      console.error(error)
      setNote({ text: 'La sauvegarde a échoué. Vérifie la connexion et réessaie.', failed: true })
    }
    setBusy(false)
  }
  const restore = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // Permet de choisir de nouveau le même fichier.
    input.value = ''
    if (!file) return
    const lists = parseBackup(await file.text().catch(() => ''))
    if (lists) props.onRestore(lists)
    else setNote({ text: 'Ce fichier n’est pas une sauvegarde de Rebasket.', failed: true })
  }

  return (
    <section class="card">
      <h2>Sauvegarde</h2>
      <p>Garde toutes tes listes dans un fichier : produits, base, notes et photos.</p>
      <button class="primary" disabled={busy} onClick={save}>{busy ? 'Préparation…' : 'Sauvegarder mes listes'}</button>
      <label class="quiet file">
        Restaurer une sauvegarde
        <input type="file" accept="application/json,.json" onChange={(e) => restore(e.currentTarget)} />
      </label>
      <p class="hint">Les listes restaurées s’ajoutent aux tiennes, sans rien remplacer.</p>
      {note && <p class={note.failed ? 'error' : 'hint'} role="status">{note.text}</p>}
    </section>
  )
}
