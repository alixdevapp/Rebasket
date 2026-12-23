import { normalize, type Product } from './model'

const NAMES: [string, string][] = [
  ['🥔', 'pomme de terre|patate'], ['🍟', 'frite'], ['🍠', 'patate douce'], ['🥥', 'lait de coco|noix de coco|coco'],
  ['🧻', 'papier toilette|essuie tout|mouchoir'], ['🍅', 'sauce tomate|tomate'], ['🥜', 'beurre de cacahuete|cacahuete|noix|amande|noisette'],
  ['🍫', 'chocolat|pate a tartiner|nutella|cacao'], ['🍪', 'biscuit|cookie|gateau'], ['🧃', 'jus|compote'], ['🍦', 'glace|sorbet'],
  ['🍌', 'banane'], ['🍎', 'pomme'], ['🍐', 'poire'], ['🍊', 'orange|clementine|mandarine'], ['🍋', 'citron'], ['🍓', 'fraise|framboise'],
  ['🍇', 'raisin'], ['🥝', 'kiwi'], ['🍍', 'ananas'], ['🥭', 'mangue'], ['🍑', 'peche|abricot|nectarine'], ['🍒', 'cerise'], ['🍉', 'pasteque'], ['🍈', 'melon'],
  ['🥑', 'avocat'], ['🥬', 'salade|laitue|epinard|chou|poireau'], ['🥕', 'carotte'], ['🥒', 'concombre|courgette|cornichon'], ['🍆', 'aubergine'],
  ['🌶️', 'poivron|piment'], ['🧅', 'oignon|echalote'], ['🧄', 'ail'], ['🍄', 'champignon'], ['🥦', 'brocoli'], ['🌽', 'mais'], ['🌿', 'persil|basilic|menthe|coriandre|herbe'],
  ['🍗', 'poulet|dinde|volaille'], ['🥓', 'lardon|bacon'], ['🍖', 'jambon|porc|cotelette'], ['🥩', 'steak|boeuf|viande|veau|agneau'], ['🌭', 'saucisse|merguez|chipolata'],
  ['🦐', 'crevette'], ['🐟', 'poisson|saumon|thon|cabillaud|sardine|colin'], ['🥛', 'lait|creme'], ['🥚', 'oeuf'], ['🧈', 'beurre|margarine'],
  ['🍶', 'yaourt|skyr'], ['🧀', 'fromage|gruyere|emmental|comte|mozzarella|camembert|parmesan|chevre'], ['🥖', 'baguette'], ['🥐', 'croissant|brioche|viennoiserie'], ['🍞', 'pain'],
  ['🍝', 'pate|spaghetti|macaroni|coquillette|lasagne'], ['🍚', 'riz|semoule'], ['🍕', 'pizza'], ['🥫', 'conserve|haricot|lentille|pois|ketchup|sauce'], ['🍲', 'soupe'],
  ['🫒', 'huile|olive'], ['🧂', 'sel|poivre|epice'], ['🍯', 'miel'], ['🍓', 'confiture'], ['🥣', 'cereale|muesli|avoine'], ['🍬', 'bonbon|sucre'], ['🌾', 'farine'],
  ['☕', 'cafe'], ['🍵', 'the|tisane|infusion'], ['💧', 'eau'], ['🍺', 'biere'], ['🍷', 'vin'], ['🥤', 'coca|soda|limonade|sirop'], ['🥔', 'chips'],
  ['🪥', 'dentifrice|brosse a dent'], ['🧴', 'shampoing|shampooing|gel douche|deodorant|creme solaire'], ['🧼', 'savon|liquide vaisselle'], ['🧽', 'eponge'], ['🧺', 'lessive|adoucissant'],
  ['🗑️', 'sac poubelle'], ['🔋', 'pile'], ['💡', 'ampoule'], ['🕯️', 'bougie'], ['👶', 'couche'], ['🐾', 'croquette|patee|litiere'], ['💐', 'fleur'],
]

const SECTIONS: Record<string, string> = {
  'fruits-legumes': '🥕', boucherie: '🥩', frais: '🥛', boulangerie: '🥖', 'epicerie-salee': '🥫', 'epicerie-sucree': '🍪',
  boissons: '🥤', surgeles: '❄️', hygiene: '🧴', maison: '🧹',
}

const PATTERNS = NAMES.flatMap(([emoji, words]) => words.split('|').map((word) => ({ emoji, word })))
  // Le nom le plus précis gagne : « pomme de terre » avant « pomme ».
  .sort((a, b) => b.word.length - a.word.length)
  .map(({ emoji, word }) => ({ emoji, pattern: new RegExp(`\\b${word.replace(/ /g, '[sx]? ')}[sx]?\\b`) }))

/** Déduite du nom, jamais enregistrée : renommer un produit change son icône. */
export function emojiFor({ name, sectionId }: Pick<Product, 'name' | 'sectionId'>): string {
  const label = normalize(name)
  // Le premier mot reconnu décrit le produit : « yaourt fraise » est un yaourt.
  let best: { emoji: string; at: number } | null = null
  for (const { emoji, pattern } of PATTERNS) {
    const at = label.search(pattern)
    if (at >= 0 && (!best || at < best.at)) best = { emoji, at }
  }
  return best?.emoji ?? SECTIONS[sectionId] ?? '🛒'
}
