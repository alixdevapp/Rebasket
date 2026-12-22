import type { FirebaseOptions } from 'firebase/app'

/**
 * Configuration du projet Firebase (voir README).
 * Ces valeurs ne sont pas secrètes : ce sont les règles de `firestore.rules` qui protègent les données.
 * Avec `null`, l'app fonctionne sur un seul téléphone, sans partage.
 */
const config: FirebaseOptions | null = {
  apiKey: 'AIzaSyAMUO_x0NqS4ArJsBrVdxHPKT--78Zk_Ew',
  authDomain: 'rebasket-1e363.firebaseapp.com',
  projectId: 'rebasket-1e363',
  storageBucket: 'rebasket-1e363.firebasestorage.app',
  messagingSenderId: '455672775654',
  appId: '1:455672775654:web:842e48d16e345e85dd0c27',
}

export const useEmulators = import.meta.env.VITE_EMULATORS === '1'

export const firebaseConfig: FirebaseOptions | null = useEmulators
  ? { projectId: 'demo-courses', apiKey: 'demo', appId: 'demo' }
  : config
