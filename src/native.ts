import { App } from '@capacitor/app'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { tr } from './i18n'

const Screen = registerPlugin<{ keepOn(options: { on: boolean }): Promise<void> }>('Screen')

const Files = registerPlugin<{ save(options: { name: string; text: string }): Promise<{ saved: boolean }> }>('Files')

/** Vrai dans l'APK, faux dans le navigateur. */
export const isNative = Capacitor.isNativePlatform()

/** L'APK tourne à une adresse interne : ses invitations doivent mener au site public. */
const PUBLIC_URL = 'https://alixdevapp.github.io/Rebasket/'

/** Le site ouvert dans un navigateur Android : l'APK y est peut-être installé, avec ses propres données. */
export const inAndroidBrowser =
  !isNative && /Android/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

/** Ouvre l'invitation dans l'APK. S'il manque, ou s'il est trop ancien, Chrome revient sur la page. */
export const appInvitationUrl = (code: string) =>
  `intent://liste?rejoindre=${code}#Intent;scheme=rebasket;package=io.github.cramy25.rebasket;` +
  `S.browser_fallback_url=${encodeURIComponent(invitationUrl(code))};end`

export function invitationUrl(code: string): string {
  const base = isNative ? PUBLIC_URL : `${location.origin}${location.pathname}`
  return `${base}#rejoindre=${code}`
}

/** Ouvre le menu de partage du téléphone. Renvoie `false` s'il n'y en a pas. */
export async function shareInvitation(url: string): Promise<boolean> {
  const message = {
    title: 'Rebasket',
    text: tr.invitationText,
    url,
  }
  if (!isNative && !navigator.share) return false
  // Fermer le menu sans rien envoyer n'est pas une erreur.
  await (isNative ? Share.share(message) : navigator.share(message)).catch(() => {})
  return true
}

/** L'app reste souvent ouverte plusieurs jours en arrière-plan : on veut aussi savoir quand elle revient. */
export function onResume(callback: () => void): () => void {
  const listener = App.addListener('resume', callback)
  return () => void listener.then((l) => l.remove())
}

/** Les invitations ouvertes avec l'APK, au démarrage ou pendant qu'il tourne. */
export function onInvitation(callback: (url: string) => void): () => void {
  const open = (link?: { url: string }) => {
    if (link?.url?.includes('rejoindre=')) callback(link.url)
  }
  App.getLaunchUrl().then(open).catch(() => {})
  const listener = App.addListener('appUrlOpen', open)
  return () => void listener.then((l) => l.remove())
}

/** Dans l'APK, Android demande où ranger le fichier. Renvoie `false` si la personne renonce. */
export async function saveFile(name: string, text: string): Promise<boolean> {
  if (isNative) return (await Files.save({ name, text })).saved
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

let screenUsers = 0

/** Garde l'écran allumé jusqu'à l'appel de la fonction renvoyée. Sans effet si l'appareil ne sait pas le faire. */
export function keepScreenOn(): () => void {
  if (isNative) {
    // Une carte de fidélité peut s'ouvrir par-dessus le mode magasin : le dernier fermé éteint.
    if (++screenUsers === 1) Screen.keepOn({ on: true }).catch(() => {})
    return () => {
      if (--screenUsers === 0) Screen.keepOn({ on: false }).catch(() => {})
    }
  }
  let lock: WakeLockSentinel | undefined
  let stopped = false
  // Le navigateur relâche l'écran dès qu'on change d'onglet : il faut le redemander au retour.
  const request = async () => {
    if (stopped || document.visibilityState !== 'visible') return
    const next = await navigator.wakeLock?.request('screen').catch(() => undefined)
    if (stopped) next?.release()
    else lock = next
  }
  request()
  document.addEventListener('visibilitychange', request)
  return () => {
    stopped = true
    document.removeEventListener('visibilitychange', request)
    lock?.release()
  }
}

/** Le bouton retour d'Android ferme d'abord le panneau ouvert, puis quitte l'app sans la tuer. */
export function handleBackButton() {
  if (!isNative) return
  App.addListener('backButton', () => {
    const panels = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    if (panels.length) panels[panels.length - 1].close()
    else App.minimizeApp()
  })
}
