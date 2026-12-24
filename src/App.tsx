import { useEffect, useMemo, useState } from 'preact/hooks'
import { firebaseConfig } from './firebase-config'
import { clearedList, newProduct, signAdditions, starterProducts, type ListState, type Product } from './model'
import { addList, changeList, currentList, dataKey, joinList, readLists, removeList, writeLists, type Lists } from './lists'
import { updateWatch } from './watch'
import { BackupCard } from './BackupCard'
import type { SavedList } from './backup'
import { ListsSheet } from './ListsSheet'
import { language, tr } from './i18n'
import { LocalStore, parseCode, readLocal, writeLocal, type Store } from './store'
import { AddBar } from './AddBar'
import { markProfileAsked, profileAsked, readProfile, writeProfile, type Member, type Profile } from './people'
import { PasteSheet } from './PasteSheet'
import { addIngredients } from './ingredients'
import { MealSheet } from './MealSheet'
import { mealsOf, saveMeal } from './meals'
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

const tabs = (): { id: Tab; label: string; icon: string }[] => [
  { id: 'liste', label: tr.tabList, icon: 'list' },
  { id: 'base', label: tr.tabBase, icon: 'repeat' },
  { id: 'produits', label: tr.tabProducts, icon: 'star' },
  { id: 'reglages', label: tr.tabSharing, icon: 'people' },
]

function invitationFromUrl(): string | null {
  return location.hash.includes('rejoindre=') ? parseCode(location.hash) : null
}

export function App() {
  // Changer de langue redessine tout l'écran, sans rien perdre de ce qui est ouvert.
  const [shownLanguage, setShownLanguage] = useState(language)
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
  const [pasting, setPasting] = useState<{ text: string; forMeal: boolean } | null>(null)
  const [openMeal, setOpenMeal] = useState<string | null>(null)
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
    // L'adresse a pu changer entre le premier affichage et maintenant : l'invitation serait perdue.
    if (invitationFromUrl()) onHash()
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
    open().catch(() => setMessage(tr.openFailed))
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
  }, [lists, state, store, shownLanguage])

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
    setOpenMeal(null)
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
        next = addList(next, next.all.some((l) => l.name === name) ? tr.restoredName(name) : name)
        writeLocal(dataKey(next.currentId), content)
      }
    } catch {
      next.all.filter((l) => !lists.all.includes(l)).forEach((l) => removeItem(dataKey(l.id)))
      return setMessage(tr.noRoomForBackup)
    }
    updateLists({ ...next, currentId: next.all[lists.all.length].id })
    setMessage(tr.restored(saved.length))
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
        <p>{message || tr.opening}</p>
        {code && (message || slow) && (lists.all.length > 1 ? (
          <button class="quiet" onClick={() => setChoosingList(true)}>{tr.openOther}</button>
        ) : (
          <button class="quiet" onClick={leave}>{tr.useUnshared}</button>
        ))}
        {listsSheet}
      </main>
    )
  }

  const { products, sections } = state
  const save = (changed: Product[]) => store.save(signAdditions(changed, products, store.people?.myId() ?? ''))
  // Seul sur la liste, savoir qui a ajouté un produit n'apprend rien.
  const authors = members && members.length > 1 ? members : []
  const myId = store.people?.myId()
  const team = myId && (!members || members.length > 1) ? { me: myId, members: members ?? [] } : null
  const showTab = (id: Tab) => {
    setTab(id)
    scrollTo(0, 0)
  }
  const clearList = () => {
    const before = products.filter((p) => p.inList)
    store.save(clearedList(products))
    setUndo({ message: tr.listCleared, run: () => store.save(before) })
  }
  const removeAll = () => {
    store.remove(products.map((p) => p.id))
    setUndo({ message: tr.allRemoved, run: () => store.save(products) })
  }
  const removeSome = (removed: Product[]) => {
    store.remove(removed.map((p) => p.id))
    setUndo({ message: tr.someRemoved(removed.length), run: () => store.save(removed) })
  }
  const addNew = (item: QuickAdd) => {
    const { name } = item
    const product = newProduct({ ...item, inList: tab !== 'produits', inBase: tab === 'base' })
    save([product])
    setMessage(tab === 'base' ? tr.addedToBase(name) : tr.added(name))
  }
  const meals = mealsOf(products)
  const meal = meals.find((m) => m.name === openMeal)
  const addPasted = (items: QuickAdd[], newMeal: { name: string; items: QuickAdd[] } | null = null) => {
    setPasting(null)
    setOpenMeal(null)
    // Annuler un vidage d'avant remettrait les produits sans ce qu'on vient d'y ajouter.
    setUndo(null)
    const added = addIngredients(products, items, (item) => newProduct({ ...item, inList: true }))
    const after = [...products.filter((p) => !added.some((a) => a.id === p.id)), ...added]
    const inMeal = newMeal ? saveMeal(after, null, newMeal.name, newMeal.items, newProduct) : []
    save([...added.filter((p) => !inMeal.some((m) => m.id === p.id)), ...inMeal])
    setMessage(items.length ? tr.pasted(items.length) : tr.mealSaved(newMeal!.name))
  }
  const addExisting = (existing: Product, { qty, shop }: QuickAdd) => {
    const p = { ...existing, qty: qty || existing.qty, shop: shop || existing.shop }
    if (tab === 'produits') {
      if (qty || shop) save([p])
      return setEditing({ product: p, isNew: false })
    }
    save([{ ...p, inList: true, checked: false, inBase: p.inBase || tab === 'base' }])
    setMessage(tr.added(p.name))
  }

  return (
    <>
      <main>
        <header class="brand">
          <button class="current-list" aria-label={tr.changeList(current.name)} onClick={() => setChoosingList(true)}>
            <Logo /><span>{current.name}</span><Icon name="down" />
          </button>
          <button class="scan" onClick={() => setScanning(true)}><Icon name="scan" />{tr.scan}</button>
        </header>
        {tab !== 'reglages' && (
          <AddBar products={products} onAdd={addNew} onPick={addExisting} onPaste={(text) => setPasting({ text, forMeal: false })} />
        )}
        {products.length === 0 && tab !== 'reglages' ? (
          <section class="welcome">
            <h1>{tr.welcomeTitle}</h1>
            <p>{tr.welcome}</p>
            <button class="primary" onClick={() => store.save(starterProducts())}>
              {tr.welcomeStart}
            </button>
            <button class="quiet" onClick={() => setPasting({ text: '', forMeal: false })}>{tr.pasteTitle}</button>
            <p class="hint">{tr.welcomeHint}</p>
          </section>
        ) : (
          <>
            {tab === 'liste' && (
              <ListView state={state} authors={authors} team={team} onPaste={() => setPasting({ text: '', forMeal: false })} onSave={(p) => store.save(p)} onAdd={(p) => save([{ ...p, inList: true, checked: false }])} onNewWeek={() => setMessage(tr.baseIsBack)} shared={!!code} onClear={clearList} onRemoveAll={removeAll} onOpen={(product) => setEditing({ product, isNew: false })} />
            )}
            {tab === 'base' && (
              <BaseView state={state} meals={meals} onMeal={setOpenMeal} onNewMeal={() => setPasting({ text: '', forMeal: true })} onSave={save} onOpen={(product) => setEditing({ product, isNew: false })} />
            )}
            {tab === 'produits' && (
              <ProductsView key={listId} state={state} shared={!!code} onRemove={removeSome} onSave={save} onOpen={(product) => setEditing({ product, isNew: false })} />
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
            onLanguage={() => setShownLanguage(language)}
            onUpdate={setUpdate} onSections={(next) => store.setSections(next)} />
        )}
      </main>

      <nav aria-label={tr.screens}>
        {tabs().map((t) => (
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
            <button onClick={() => { undo.run(); setUndo(null) }}>{tr.undo}</button>
          </span>
        )}
      </div>

      {listsSheet}
      {pasting && <PasteSheet {...pasting} products={products} onAdd={addPasted} onClose={() => setPasting(null)} />}
      {meal && (
        <MealSheet
          key={meal.name}
          meal={meal}
          onAdd={addPasted}
          onSave={(name, items) => {
            setUndo(null)
            save(saveMeal(products, meal.name, name, items, newProduct))
            setOpenMeal(items.length ? name : null)
          }}
          onClose={() => setOpenMeal(null)}
        />
      )}
      {scanning && (
        <Scanner
          products={products}
          onClose={() => setScanning(false)}
          onAdd={(p) => save([{ ...p, inList: true, checked: false }])}
          onOpen={(product, isNew) => {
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
        <Sheet title={tr.joinTitle} onClose={closeInvitation}>
          {inAndroidBrowser && (
            <>
              <p>{tr.joinAppInstalled}</p>
              <a class="primary" href={appInvitationUrl(invitation)}>{tr.joinOpenApp}</a>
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
      else setError(tr.joinUnknown)
    } catch {
      setError(tr.joinFailed)
    }
    setBusy(false)
  }
  if (!firebaseConfig) return <p>{tr.joinDisabled}</p>
  return (
    <>
      <p>
        {tr.joinExplained}
        {props.isNew && ` ${tr.joinKeepsLists}`}
      </p>
      {error && <p class="error" role="alert">{error}</p>}
      <button class={inAndroidBrowser ? 'quiet' : 'primary'} disabled={busy} onClick={join}>
        {busy ? tr.joining : inAndroidBrowser ? tr.joinInBrowser : tr.join}
      </button>
    </>
  )
}
