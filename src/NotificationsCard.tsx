import { useEffect, useState } from 'preact/hooks'
import { notificationsOn, setNotifications } from './watch'

/** Dans l'APK seulement : être prévenu quand quelqu'un ajoute un produit. */
export function NotificationsCard() {
  const [on, setOn] = useState(false)
  const [refused, setRefused] = useState(false)
  useEffect(() => void notificationsOn().then(setOn, () => {}), [])

  const change = async (wanted: boolean) => {
    const obtained = await setNotifications(wanted).catch(() => false)
    setOn(obtained)
    setRefused(wanted && !obtained)
  }

  return (
    <section class="card">
      <h2>Notifications</h2>
      <label class="setting">
        <span>Me prévenir quand quelqu’un ajoute un produit</span>
        <span class="switch">
          <input type="checkbox" role="switch" checked={on} onChange={(e) => {
            // Le bouton ne s'allume qu'avec l'accord d'Android.
            e.currentTarget.checked = on
            change(!on)
          }} />
          <span />
        </span>
      </label>
      {refused && <p class="error" role="alert">Android bloque les notifications de Rebasket. Autorise-les dans les réglages du téléphone, puis réessaie.</p>}
      <p class="hint">Rebasket regarde vos listes partagées environ toutes les 15 minutes. Android peut attendre plus longtemps pour économiser la batterie.</p>
    </section>
  )
}
