import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'

/** Vrai dans l'APK, faux dans le navigateur. */
export const isNative = Capacitor.isNativePlatform()

/** L'APK tourne à une adresse interne : ses invitations doivent mener au site public. */
const PUBLIC_URL = 'https://cramy25.github.io/Rebasket/'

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
    text: 'Rejoins notre liste de courses. Ouvre ce lien, ou colle-le dans l’onglet Partage de Rebasket.',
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

/** Le bouton retour d'Android ferme d'abord le panneau ouvert, puis quitte l'app sans la tuer. */
export function handleBackButton() {
  if (!isNative) return
  App.addListener('backButton', () => {
    const panels = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    if (panels.length) panels[panels.length - 1].close()
    else App.minimizeApp()
  })
}
