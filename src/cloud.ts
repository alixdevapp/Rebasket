import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDocFromServer,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  updateDoc,
  writeBatch,
  type FirestoreError,
} from 'firebase/firestore'
import { firebaseConfig, useEmulators } from './firebase-config'
import { DEFAULT_SECTIONS, randomId, type ListState, type Product, type Section } from './model'
import type { Store } from './store'

const app = initializeApp(firebaseConfig!)
const auth = getAuth(app)
// Le cache sur le téléphone garde la liste utilisable sans réseau, au fond du magasin.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

async function signIn() {
  await auth.authStateReady()
  if (!auth.currentUser) await signInAnonymously(auth)
}

const BATCH_LIMIT = 400

/** Met la liste de ce téléphone en ligne et renvoie son code d'accès. */
export async function createSharedList(state: ListState): Promise<string> {
  await signIn()
  const code = randomId(20)
  await setDoc(doc(db, 'lists', code), { sections: state.sections })
  await writeProducts(code, state.products)
  return code
}

export async function sharedListExists(code: string): Promise<boolean> {
  await signIn()
  return (await getDocFromServer(doc(db, 'lists', code))).exists()
}

async function writeProducts(code: string, products: Product[]) {
  const commits: Promise<void>[] = []
  for (let i = 0; i < products.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const p of products.slice(i, i + BATCH_LIMIT)) batch.set(doc(db, 'lists', code, 'products', p.id), p)
    commits.push(batch.commit())
  }
  await Promise.all(commits)
}

export class CloudStore implements Store {
  private onError: (message: string) => void = () => {}
  private known = new Map<string, Product>()

  constructor(private code: string) {}

  subscribe(onChange: (state: ListState) => void, onError: (message: string) => void) {
    this.onError = onError
    let sections: Section[] | null = null
    let products: Product[] | null = null
    let stopped = false
    const stops: (() => void)[] = []
    const emit = () => sections && products && onChange({ sections, products })

    signIn().then(() => {
      if (stopped) return
      stops.push(
        onSnapshot(doc(db, 'lists', this.code), (snap) => {
          sections = (snap.data()?.sections as Section[] | undefined) ?? DEFAULT_SECTIONS
          emit()
        }, this.fail),
        onSnapshot(collection(db, 'lists', this.code, 'products'), (snap) => {
          products = snap.docs.map((d) => d.data() as Product)
          this.known = new Map(products.map((p) => [p.id, p]))
          emit()
        }, this.fail),
      )
    }, this.fail)

    return () => {
      stopped = true
      stops.forEach((stop) => stop())
    }
  }

  // Hors ligne, Firestore ne confirme l'écriture qu'au retour du réseau : l'écran n'attend donc jamais.
  save(products: Product[]) {
    const batches: Promise<void>[] = []
    for (let i = 0; i < products.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db)
      for (const p of products.slice(i, i + BATCH_LIMIT)) {
        const ref = doc(db, 'lists', this.code, 'products', p.id)
        const before = this.known.get(p.id)
        if (!before) {
          batch.set(ref, p)
          continue
        }
        // On n'envoie que ce qui a changé, pour que cocher d'un côté et noter de l'autre ne s'écrasent pas.
        const changes = Object.fromEntries(
          Object.entries(p).filter(([key, value]) => before[key as keyof Product] !== value),
        )
        if (Object.keys(changes).length) batch.update(ref, changes)
      }
      batches.push(batch.commit())
    }
    Promise.all(batches).catch(this.fail)
  }

  remove(id: string) {
    deleteDoc(doc(db, 'lists', this.code, 'products', id)).catch(this.fail)
  }

  setSections(sections: Section[]) {
    updateDoc(doc(db, 'lists', this.code), { sections }).catch(this.fail)
  }

  private fail = (error: FirestoreError | Error) => {
    console.error(error)
    const code = 'code' in error ? error.code : ''
    // L'autre téléphone vient de supprimer ce produit : rien à signaler.
    if (code === 'not-found') return
    this.onError(
      code === 'resource-exhausted'
        ? 'Le quota gratuit du jour est atteint. La liste se synchronisera demain.'
        : 'La synchronisation a échoué. Vérifie la connexion puis rouvre l’app.',
    )
  }
}
