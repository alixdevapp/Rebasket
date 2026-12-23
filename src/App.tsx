import { useEffect, useMemo, useState } from 'preact/hooks'
import { firebaseConfig } from './firebase-config'
import { clearedList, newProduct, signAdditions, starterProducts, type ListState, type Product } from './model'
import { addList, changeList, currentList, dataKey, joinList, readLists, removeList, writeLists, type Lists } from './lists'
import { updateWatch } from './watch'
import { BackupCard } from './BackupCard'
import type { SavedList } from './backup'
import { ListsSheet } from './ListsSheet'
import { LocalStore, parseCode, readLocal, writeLocal, type Store } from './store'
import { AddBar } from './AddBar'
import { markProfileAsked, profileAsked, readProfile, writeProfile, type Member, type Profile } from './people'
import { PeopleCard, ProfileSheet } from './Profiles'
import type { QuickAdd } from './quickAdd'
import { BaseView, ListView, ProductsView } from './views'
import { ProductSheet } from './ProductSheet'
import { Scanner } from './Scanner'
import { Settings } from './Settings'
import { removeItem } from './storage'
import { appInvitationUrl, inAndroidBrowser, isNative, onInvitation, onResume } from './native'
import { findUpdateQuietly, type Update } from './updates'
import { UpdateSheet } from './UpdateSheet'
import { Icon, Logo, Sheet } from './ui'

type Tab = 'liste' | 'base' | 'produits' | 'reglages'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'liste', label: 'Liste', icon: 'list' },
  { id: 'base', label: 'Base', icon: 'repeat' },
  { id: 'produits', label: 'Produits', icon: 'star' },
  { id: 'reglages', label: 'Partage', icon: 'people' },
]

function invitationFromUrl(): string | null {
  return location.hash.includes('rejoindre=') ? parseCode(location.hash) : null
}

export function App() {
  const [lists, setLists] = useState(readLists)
  const [choosingList, setChoosingList] = useState(false)
  const current = currentList(lists)
  const { id: listId, code } = current
  const [store, setStore] = useState<Store | null>(null)
  const [state, setState] = useState<ListState | null>(null)
  const [message, setMessage] = useState('')
  const [undo, setUndo] = useState<{ message: string; run: () => void } | null>(null)
  const [tab, setTab] = useState<Tab>('liste')
  const [editing, setEditing] = useState<{ product: Product; isNew: boolean } | null>(null)
  const [scanning, setScanning] = useState(false)
  const [invitation, setInvitation] = useState(invitationFromUrl)
  const [profile, setProfile] = useState(readProfile)
  const [members, setMembers] = useState<Member[] | null>([])
  const [editingProfile, setEditingProfile] = useState(false)
  const [slow, setSlow] = useState(false)
  const [update, setUpdate] = useState<Update | null>(null)

  useEffect(() => {
    if (!isNative) return
    const check = (when: 'start' | 'resume') => findUpdateQuietly(when).then((found) => found && setUpdate(found))
    check('start')
    return onResume(() => check('resume'))
  }, [])

  useEffect(() => (isNative ? onInvitation((url) => setInvitation(parseCode(url))) : undefined), [])

  useEffect(() => {
    const onHash = () => setInvitation(invitationFromUrl())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    let stop = () => {}
    let cancelled = false
    setState(null)
    setStore(null)
    const open = async () => {
      const next: Store = code && firebaseConfig ? new (await import('./cloud')).CloudStore(code) : new LocalStore(dataKey(listId))
      if (cancelled) return
      setStore(next)
      stop = next.subscribe(setState, setMessage)
    }
    open().catch(() => setMessage('L’app n’a pas pu ouvrir la liste. Vérifie la connexion puis rouvre-la.'))
    return () => {
      cancelled = true
      stop()
    }
  }, [listId, code])

  // Quitter le partage n'est proposé que si l'ouverture traîne, pour ne pas le toucher par erreur au démarrage.
  const opening = !state
  useEffect(() => {
    setSlow(false)
    if (!opening) return
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [opening, listId, code])

  useEffect(() => {
    setMembers([])
    return store?.people?.subscribe(setMembers)
  }, [store])

  useEffect(() => {
    if (profile) store?.people?.join(profile)
  }, [store, profile])

  // Une seule question, au premier démarrage avec une liste partagée.
  useEffect(() => {
    if (code && state && !profile && !profileAsked()) setEditingProfile(true)
  }, [code, state, profile])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 6000)
    return () => clearTimeout(timer)
  }, [message])

  // Au retour dans l'app aussi : ce qui est arrivé entre-temps est maintenant à l'écran.
  useEffect(() => {
    if (!state || !store) return
    const update = () => updateWatch(lists, state, store.people?.myId() ?? null)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [lists, state, store])

  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 10_000)
    return () => clearTimeout(timer)
  }, [undo])

  const closeProfile = () => {
    markProfileAsked()
    setEditingProfile(false)
  }
  const saveProfile = (next: Profile) => {
    writeProfile(next)
    setProfile(next)
    closeProfile()
  }

  const updateLists = (next: Lists) => {
    writeLists(next)
    setLists(next)
    setChoosingList(false)
    if (next.currentId === listId) return
    setEditing(null)
    setUndo(null)
    setTab('liste')
  }
  const isEmpty = !code && state?.products.length === 0
  const join = (next: string) => updateLists(joinList(lists, next, isEmpty))
  const leave = () => {
    const myId = store?.people?.myId()
    if (myId) store?.people?.remove(myId)
    // Les produits mis de côté avant le partage reviennent. Sans eux, la liste n'a plus rien à montrer.
    const hadProducts = readLocal(dataKey(listId)).products.length > 0
    updateLists(hadProducts || lists.all.length === 1 ? changeList(lists, listId, { code: null }) : removeList(lists, listId))
  }
  const collectLists = (): Promise<SavedList[]> =>
    Promise.all(lists.all.map(async ({ id, name, code }) => {
      const { sections, products } = code ? await (await import('./cloud')).fetchSharedList(code) : readLocal(dataKey(id))
      return { name, sections, products }
    }))
  const restore = (saved: SavedList[]) => {
    let next = lists
    try {
      for (const { name, ...content } of saved) {
        next = addList(next, next.all.some((l) => l.name === name) ? `${name} (sauvegarde)` : name)
        writeLocal(dataKey(next.currentId), content)
      }
    } catch {
      next.all.filter((l) => !lists.all.includes(l)).forEach((l) => removeItem(dataKey(l.id)))
      return setMessage('Ce téléphone n’a pas assez de place pour cette sauvegarde.')
    }
    updateLists({ ...next, currentId: next.all[lists.all.length].id })
    setMessage(saved.length > 1 ? `${saved.length} listes restaurées` : 'Liste restaurée')
  }
  const rename = (name: string) => {
    updateLists(changeList(lists, listId, { name }))
    store?.rename?.(name)
  }

  // Le nom d'une liste partagée est commun : il suit ce que l'autre téléphone a choisi.
  const sharedName = state?.name
  useEffect(() => {
    if (sharedName && sharedName !== current.name) updateLists(changeList(lists, listId, { name: sharedName }))
  }, [sharedName])

  const closeInvitation = () => {
    history.replaceState(null, '', location.pathname + location.search)
    setInvitation(null)
  }

  // L'invitation d'une liste déjà rejointe l'ouvre, sans rien demander.
  const invitationKnown = lists.all.some((l) => l.code === invitation)
  useEffect(() => {
    if (!invitation || !invitationKnown) return
    if (invitation !== code) join(invitation)
    if (!inAndroidBrowser) closeInvitation()
  }, [invitation, invitationKnown])

  // Le produit ouvert suit les changements faits sur l'autre téléphone.
  const open = useMemo(() => {
    if (!editing) return null
    const live = state?.products.find((p) => p.id === editing.product.id)
    return live ? { product: live, isNew: false } : editing.isNew ? editing : null
  }, [editing, state])

  const listsSheet = choosingList && (
    <ListsSheet
      lists={lists}
      onSelect={(id) => updateLists({ ...lists, currentId: id })}
      onCreate={(name) => updateLists(addList(lists, name))}
      onInvitation={(next) => {
        setChoosingList(false)
        setInvitation(next)
      }}
      onClose={() => setChoosingList(false)}
    />
  )

  if (!state || !store) {
    return (
      <main class="loading">
        <p>{message || 'Ouverture de la liste…'}</p>
        {code && (message || slow) && (lists.all.length > 1 ? (
          <button class="quiet" onClick={() => setChoosingList(true)}>Ouvrir une autre liste</button>
        ) : (
          <button class="quiet" onClick={leave}>Utiliser ce téléphone sans partage</button>
        ))}
        {listsSheet}
      </main>
    )
  }

  const { products, sections } = state
  const save = (changed: Product[]) => store.save(signAdditions(changed, products, store.people?.myId() ?? ''))
  // Seul sur la liste, savoir qui a ajouté un produit n'apprend rien.
  const authors = members && members.length > 1 ? members : []
  const showTab = (id: Tab) => {
    setTab(id)
    scrollTo(0, 0)
  }
  const clearList = () => {
    const before = products.filter((p) => p.inList)
    store.save(clearedList(products))
    setUndo({ message: 'La liste de courses est vide.', run: () => store.save(before) })
  }
  const removeAll = () => {
    store.remove(products.map((p) => p.id))
    setUndo({ message: 'Tous les produits sont supprimés.', run: () => store.save(products) })
  }
  const addNew = (item: QuickAdd) => {
    const { name } = item
    const product = newProduct({ ...item, inList: tab !== 'produits', inBase: tab === 'base' })
    save([product])
    setMessage(tab === 'base' ? `${name} ajouté à la base et à la liste` : `${name} ajouté`)
  }
  const addExisting = (existing: Product, { qty, shop }: QuickAdd) => {
    const p = { ...existing, qty: qty || existing.qty, shop: shop || existing.shop }
    if (tab === 'produits') {
      if (qty || shop) save([p])
      return setEditing({ product: p, isNew: false })
    }
    save([{ ...p, inList: true, checked: false, inBase: p.inBase || tab === 'base' }])
    setMessage(`${p.name} ajouté`)
  }

  return (
    <>
      <main>
        <header class="brand">
          <button class="current-list" aria-label={`${current.name}, changer de liste`} onClick={() => setChoosingList(true)}>
            <Logo /><span>{current.name}</span><Icon name="down" />
          </button>
          <button class="scan" onClick={() => setScanning(true)}><Icon name="scan" />Scanner</button>
        </header>
        {tab !== 'reglages' && (
          <AddBar products={products} onAdd={addNew} onPick={addExisting} />
        )}
        {products.length === 0 && tab !== 'reglages' ? (
          <section class="welcome">
            <h1>On commence par quoi&nbsp;?</h1>
            <p>La base, c’est ce que vous achetez chaque semaine. Elle revient toute seule dans la liste.</p>
            <button class="primary" onClick={() => store.save(starterProducts())}>
              Partir de 20 produits courants
            </button>
            <p class="hint">Ou ajoute ton premier produit avec le champ du haut.</p>
          </section>
        ) : (
          <>
            {tab === 'liste' && (
              <ListView state={state} authors={authors} onSave={(p) => store.save(p)} onAdd={(p) => save([{ ...p, inList: true, checked: false }])} onNewWeek={() => setMessage('La base est de retour.')} shared={!!code} onClear={clearList} onRemoveAll={removeAll} onOpen={(product) => setEditing({ product, isNew: false })} />
            )}
            {tab === 'base' && (
              <BaseView state={state} onSave={save} onOpen={(product) => setEditing({ product, isNew: false })} />
            )}
            {tab === 'produits' && (
              <ProductsView state={state} onSave={save} onOpen={(product) => setEditing({ product, isNew: false })} />
            )}
          </>
        )}
        {tab === 'reglages' && (
          <Settings
            people={
              <PeopleCard
                profile={profile}
                shared={!!store.people}
                myId={store.people?.myId() ?? null}
                members={members}
                onEdit={() => setEditingProfile(true)}
                onRemove={(id) => store.people?.remove(id)}
              />
            }
            backup={<BackupCard collect={collectLists} onRestore={restore} />}
            state={state}
            list={current}
            canDelete={lists.all.length > 1}
            onShared={(next) => updateLists(changeList(lists, listId, { code: next }))}
            onLeave={leave}
            onInvitation={setInvitation}
            onRename={rename}
            onDelete={() => {
              updateLists(removeList(lists, listId))
              removeItem(dataKey(listId))
            }}
            onUpdate={setUpdate} onSections={(next) => store.setSections(next)} />
        )}
      </main>

      <nav aria-label="Écrans">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => showTab(t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </nav>

      <div class="toast" role="status">{message && <span>{message}</span>}
        {undo && (
          <span>
            {undo.message}
            <button onClick={() => { undo.run(); setUndo(null) }}>Annuler</button>
          </span>
        )}
      </div>

      {listsSheet}
      {scanning && (
        <Scanner
          products={products}
          onClose={() => setScanning(false)}
          onFound={(product, isNew) => {
            setScanning(false)
            setEditing({ product, isNew })
          }}
        />
      )}
      {open && (
        <ProductSheet
          key={open.product.id}
          product={open.product}
          isNew={open.isNew}
          shared={!!code}
          sections={sections}
          shops={products.map((p) => p.shop)}
          author={authors.find((m) => open.product.inList && m.id === open.product.addedBy)}
          onClose={() => setEditing(null)}
          onSave={(product) => save([product])}
          onDelete={() => {
            store.remove([open.product.id])
            setEditing(null)
          }}
        />
      )}
      {editingProfile && !update && !invitation && <ProfileSheet profile={profile} onSave={saveProfile} onClose={closeProfile} />}
      {update && <UpdateSheet update={update} onClose={() => setUpdate(null)} />}
      {invitation && (!invitationKnown || inAndroidBrowser) && (
        <Sheet title="Rejoindre la liste partagée" onClose={closeInvitation}>
          {inAndroidBrowser && (
            <>
              <p>L’app Rebasket est installée sur ce téléphone&nbsp;? Rejoins la liste dans l’app : le navigateur garde la sienne à part.</p>
              <a class="primary" href={appInvitationUrl(invitation)}>Ouvrir dans l’app Rebasket</a>
            </>
          )}
          {!invitationKnown && <JoinConfirm
            code={invitation}
            isNew={!isEmpty}
            onJoined={() => {
              closeInvitation()
              join(invitation)
            }}
          />}
        </Sheet>
      )}
    </>
  )
}

function JoinConfirm(props: { code: string; isNew: boolean; onJoined: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const join = async () => {
    setBusy(true)
    setError('')
    try {
      const { sharedListExists } = await import('./cloud')
      if (await sharedListExists(props.code)) props.onJoined()
      else setError('Aucune liste ne correspond à cette invitation. Demande un nouveau lien.')
    } catch {
      setError('Impossible de joindre la liste. Vérifie la connexion et réessaie.')
    }
    setBusy(false)
  }
  if (!firebaseConfig) return <p>Le partage n’est pas encore activé dans cette version de l’app.</p>
  return (
    <>
      <p>
        Vous verrez la même liste sur vos deux téléphones.
        {props.isNew && ' Elle s’ajoute à tes listes, qui ne changent pas.'}
      </p>
      {error && <p class="error" role="alert">{error}</p>}
      <button class={inAndroidBrowser ? 'quiet' : 'primary'} disabled={busy} onClick={join}>
        {busy ? 'Connexion…' : inAndroidBrowser ? 'Rejoindre dans ce navigateur' : 'Rejoindre la liste'}
      </button>
    </>
  )
}
