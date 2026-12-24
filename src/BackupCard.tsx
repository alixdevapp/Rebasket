import { useState } from 'preact/hooks'
import { backupName, backupText, parseBackup, type SavedList } from './backup'
import { mergeCards, parseCards, readCards, writeCards } from './cards'
import { tr } from './i18n'
import { saveFile } from './native'

/** Enregistrer toutes les listes dans un fichier, et les reprendre depuis ce fichier. */
export function BackupCard(props: { collect: () => Promise<SavedList[]>; onRestore: (lists: SavedList[]) => void }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null)

  const save = async () => {
    setBusy(true)
    setNote(null)
    try {
      if (await saveFile(backupName(), backupText(await props.collect(), readCards()))) setNote({ text: tr.backupSaved })
    } catch (error) {
      console.error(error)
      setNote({ text: tr.backupFailed, failed: true })
    }
    setBusy(false)
  }
  const restore = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // Permet de choisir de nouveau le même fichier.
    input.value = ''
    if (!file) return
    const text = await file.text().catch(() => '')
    const lists = parseBackup(text)
    if (lists) {
      const cards = parseCards(JSON.parse(text).cards)
      if (cards.length) writeCards(mergeCards(readCards(), cards))
      props.onRestore(lists)
    } else setNote({ text: tr.notABackup, failed: true })
  }

  return (
    <section class="card">
      <h2>{tr.backup}</h2>
      <p>{tr.backupExplained}</p>
      <button class="primary" disabled={busy} onClick={save}>{busy ? tr.preparing : tr.backupNow}</button>
      <label class="quiet file">
        {tr.restore}
        <input type="file" accept="application/json,.json" onChange={(e) => restore(e.currentTarget)} />
      </label>
      <p class="hint">{tr.restoreHint}</p>
      {note && <p class={note.failed ? 'error' : 'hint'} role="status">{note.text}</p>}
    </section>
  )
}
