import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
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
import { completeProduct, DEFAULT_SECTIONS, randomId, type ListState, type Product, type Section } from './model'
import type { Member, People } from './people'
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

/** Un magasin vide n'est pas envoyé : les règles Firestore d'avant la version 1.2 refusent ce champ. */
function toDocument(product: Product): Partial<Product> {
  const { shop, ...rest } = product
  return shop ? product : rest
}

/** Met la liste de ce téléphone en ligne et renvoie son code d'accès. */
export async function createSharedList(state: ListState, name: string): Promise<string> {
  await signIn()
  const code = randomId(20)
  const list = doc(db, 'lists', code)
  await setDoc(list, { sections: state.sections, name }).catch((error: FirestoreError) => {
    // Les règles Firestore d'avant la version 1.5 refusent le nom : la liste se partage sans lui.
    if (error.code !== 'permission-denied') throw error
    return setDoc(list, { sections: state.sections })
  })
  await writeProducts(code, state.products)
  return code
}

export async function sharedListExists(code: string): Promise<boolean> {
  await signIn()
  return (await getDocFromServer(doc(db, 'lists', code))).exists()
}

/** Le contenu d'une liste partagée, pour la sauvegarde. Sans réseau, celui gardé sur le téléphone. */
export async function fetchSharedList(code: string): Promise<ListState> {
  await signIn()
  const [list, products] = await Promise.all([
    getDoc(doc(db, 'lists', code)),
    getDocs(collection(db, 'lists', code, 'products')),
  ])
  return {
    sections: (list.data()?.sections as Section[] | undefined) ?? DEFAULT_SECTIONS,
    products: products.docs.map((d) => completeProduct(d.data() as Product)),
  }
}

async function writeProducts(code: string, products: Product[]) {
  const commits: Promise<void>[] = []
  for (let i = 0; i < products.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const p of products.slice(i, i + BATCH_LIMIT)) batch.set(doc(db, 'lists', code, 'products', p.id), toDocument(p))
    commits.push(batch.commit())
  }
  await Promise.all(commits)
}

function peopleOf(code: string): People {
  const members = collection(db, 'lists', code, 'members')
  // Les profils sont un plus : s'ils échouent, la liste elle-même continue de marcher sans message.
  const ignore = (error: Error) => console.warn('Profils indisponibles', error)
  return {
    myId: () => auth.currentUser?.uid ?? null,
    subscribe(onChange) {
      let stop = () => {}
      let stopped = false
      signIn().then(() => {
        if (stopped) return
        stop = onSnapshot(members, (snap) => onChange(snap.docs.map((d) => d.data() as Member)), (error) => {
          ignore(error)
          if (error.code === 'permission-denied') onChange(null)
        })
      }, ignore)
      return () => {
        stopped = true
        stop()
      }
    },
    join(profile) {
      signIn().then(() => {
        const id = auth.currentUser!.uid
        const member: Member = { id, name: profile.name, avatar: profile.avatar, seen: Date.now() }
        return setDoc(doc(members, id), member)
      }).catch(ignore)
    },
    remove: (id) => void deleteDoc(doc(members, id)).catch(ignore),
  }
}

export class CloudStore implements Store {
  readonly people: People
  private onError: (message: string) => void = () => {}
  private known = new Map<string, Product>()

  constructor(private code: string) {
    this.people = peopleOf(code)
  }

  subscribe(onChange: (state: ListState) => void, onError: (message: string) => void) {
    this.onError = onError
    let sections: Section[] | null = null
    let products: Product[] | null = null
    let name: string | undefined
    let stopped = false
    const stops: (() => void)[] = []
    const emit = () => sections && products && onChange({ name, sections, products })

    signIn().then(() => {
      if (stopped) return
      stops.push(
        onSnapshot(doc(db, 'lists', this.code), (snap) => {
          sections = (snap.data()?.sections as Section[] | undefined) ?? DEFAULT_SECTIONS
          name = snap.data()?.name as string | undefined
          emit()
        }, this.fail),
        onSnapshot(collection(db, 'lists', this.code, 'products'), (snap) => {
          products = snap.docs.map((d) => completeProduct(d.data() as Product))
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
    const before = this.known
    this.commit(products, before).catch((error: FirestoreError) => {
      if (error.code !== 'permission-denied' || !products.some((p) => p.shop)) return this.fail(error)
      // Règles pas encore mises à jour : mieux vaut garder le produit sans son magasin que le perdre.
      const withoutShop = products.map((p) => ({ ...p, shop: before.get(p.id)?.shop ?? '' }))
      this.commit(withoutShop, before).then(
        () => this.onError('Produit enregistré sans le magasin. Il faut d’abord mettre à jour les règles Firebase.'),
        this.fail,
      )
    })
  }

  private async commit(products: Product[], known: Map<string, Product>) {
    const batches: Promise<void>[] = []
    for (let i = 0; i < products.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db)
      for (const p of products.slice(i, i + BATCH_LIMIT)) {
        const ref = doc(db, 'lists', this.code, 'products', p.id)
        const before = known.get(p.id)
        if (!before) {
          batch.set(ref, toDocument(p))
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
    await Promise.all(batches)
  }

  remove(ids: string[]) {
    for (let i = 0; i < ids.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db)
      for (const id of ids.slice(i, i + BATCH_LIMIT)) batch.delete(doc(db, 'lists', this.code, 'products', id))
      batch.commit().catch(this.fail)
    }
  }

  setSections(sections: Section[]) {
    updateDoc(doc(db, 'lists', this.code), { sections }).catch(this.fail)
  }

  rename(name: string) {
    updateDoc(doc(db, 'lists', this.code), { name }).catch((error: FirestoreError) => {
      if (error.code !== 'permission-denied') return this.fail(error)
      this.onError('Le nom a changé sur ce téléphone seulement. Il faut d’abord mettre à jour les règles Firebase.')
    })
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
