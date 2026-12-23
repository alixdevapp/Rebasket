import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { handleBackButton, isNative } from './native'
import { loadStorage } from './storage'
import './style.css'

// L'APK contient déjà tous les fichiers : le cache hors ligne ne sert qu'au site.
if (!isNative) registerSW({ immediate: true })
handleBackButton()
loadStorage().then(() => render(<App />, document.getElementById('app')!))
