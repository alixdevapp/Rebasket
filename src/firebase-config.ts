import type { FirebaseOptions } from 'firebase/app'

/**
 * À remplacer par la configuration de votre projet Firebase (voir README).
 * Ces valeurs ne sont pas secrètes : ce sont les règles de `firestore.rules` qui protègent les données.
 * Tant que c'est `null`, l'app fonctionne sur un seul téléphone, sans partage.
 */
const config: FirebaseOptions | null = null

export const useEmulators = import.meta.env.VITE_EMULATORS === '1'

export const firebaseConfig: FirebaseOptions | null = useEmulators
  ? { projectId: 'demo-courses', apiKey: 'demo', appId: 'demo' }
  : config
