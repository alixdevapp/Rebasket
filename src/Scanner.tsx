import { useEffect, useRef, useState } from 'preact/hooks'
import { canonicalBarcode, createDetector, isValidBarcode, lookupBarcode } from './barcode'
import { newProduct, type Product } from './model'
import { Sheet } from './ui'

const SCAN_INTERVAL = 150

export function Scanner(props: {
  products: Product[]
  onFound: (product: Product, isNew: boolean) => void
  onClose: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<'starting' | 'on' | 'denied' | 'failed'>('starting')
  const [typed, setTyped] = useState('')
  const [searching, setSearching] = useState('')
  const [error, setError] = useState('')
  const closed = useRef(false)

  const find = async (raw: string) => {
    const barcode = canonicalBarcode(raw)
    const known = props.products.find((p) => p.barcode === barcode)
    if (known) return props.onFound(known, false)
    setSearching(barcode)
    const blank = newProduct({ name: '', barcode, sectionId: 'divers' })
    const found = await lookupBarcode(barcode).catch(() => null)
    if (!closed.current) props.onFound(found ?? blank, true)
  }

  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout>
    let last = ''

    const start = async () => {
      if (!navigator.mediaDevices) return setCamera('failed')
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      const detector = await createDetector()
      if (closed.current || !video.current) return stream.getTracks().forEach((t) => t.stop())
      video.current.srcObject = stream
      await video.current.play()
      setCamera('on')

      const tick = async () => {
        if (closed.current || !video.current) return
        const codes = await detector.detect(video.current).catch(() => [])
        const code = codes.map((c) => c.rawValue).find(isValidBarcode)
        // Deux lectures identiques de suite, pour ne pas se tromper de produit.
        if (code && code === last) {
          stream?.getTracks().forEach((t) => t.stop())
          navigator.vibrate?.(60)
          return find(code)
        }
        last = code ?? ''
        timer = setTimeout(tick, SCAN_INTERVAL)
      }
      tick()
    }

    start().catch((e: Error) => {
      stream?.getTracks().forEach((t) => t.stop())
      if (!closed.current) setCamera(e.name === 'NotAllowedError' ? 'denied' : 'failed')
    })
    return () => {
      closed.current = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const submit = (e: Event) => {
    e.preventDefault()
    const code = typed.replace(/\D/g, '')
    if (!isValidBarcode(code)) return setError('Ce numéro ne correspond pas à un code-barres. Vérifie les chiffres.')
    find(code)
  }

  return (
    <Sheet title="Scanner un produit" onClose={props.onClose}>
      {searching ? (
        <p role="status">Recherche du produit {searching}…</p>
      ) : (
        <>
          {camera === 'denied' && <p class="error">L’app n’a pas accès à l’appareil photo. Autorise-le dans les réglages du site, ou tape le numéro.</p>}
          {camera === 'failed' && <p class="error">L’appareil photo ne répond pas. Tape le numéro sous le code-barres.</p>}
          {(camera === 'on' || camera === 'starting') && (
            <div class="camera">
              <video ref={video} playsInline muted />
              <span>{camera === 'on' ? 'Place le code-barres dans le cadre' : 'Ouverture de l’appareil photo…'}</span>
            </div>
          )}
          <form onSubmit={submit}>
            <label>
              Numéro du code-barres
              <input inputMode="numeric" value={typed} placeholder="3017620422003" onInput={(e) => { setTyped(e.currentTarget.value); setError('') }} />
            </label>
            {error && <p class="error" role="alert">{error}</p>}
            <button class="quiet" type="submit" disabled={!typed}>Chercher ce numéro</button>
          </form>
        </>
      )}
    </Sheet>
  )
}
