import { useEffect, useRef, useState } from 'preact/hooks'
import { createDetector, type DetectedCode } from './barcode'
import { tr } from './i18n'

const SCAN_INTERVAL = 150

/** Cherche un code devant l'appareil photo, le donne une seule fois, puis éteint l'appareil. */
export function Camera(props: { formats: readonly string[]; accept: (code: DetectedCode) => boolean; onCode: (code: DetectedCode) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(props)
  latest.current = props
  const [status, setStatus] = useState<'starting' | 'on' | 'denied' | 'failed'>('starting')

  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout>
    let last = ''
    let closed = false
    const stop = () => stream?.getTracks().forEach((t) => t.stop())

    const start = async () => {
      if (!navigator.mediaDevices) return setStatus('failed')
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      const detector = await createDetector(props.formats)
      if (closed || !video.current) return stop()
      video.current.srcObject = stream
      await video.current.play()
      if (closed) return
      setStatus('on')

      const tick = async () => {
        if (closed || !video.current) return
        const codes = await detector.detect(video.current).catch(() => [])
        if (closed) return
        const code = codes.find((c) => latest.current.accept(c))
        // Deux lectures identiques de suite, pour ne pas se tromper de code.
        if (code && code.rawValue === last) {
          stop()
          navigator.vibrate?.(60)
          return latest.current.onCode(code)
        }
        last = code?.rawValue ?? ''
        timer = setTimeout(tick, SCAN_INTERVAL)
      }
      tick()
    }

    start().catch((e: Error) => {
      stop()
      if (!closed) setStatus(e.name === 'NotAllowedError' ? 'denied' : 'failed')
    })
    return () => {
      closed = true
      clearTimeout(timer)
      stop()
    }
  }, [])

  if (status === 'denied') return <p class="error">{tr.cameraDenied}</p>
  if (status === 'failed') return <p class="error">{tr.cameraFailed}</p>
  return (
    <div class="camera">
      <video ref={video} playsInline muted />
      <span>{status === 'on' ? tr.cameraOn : tr.cameraStarting}</span>
    </div>
  )
}
