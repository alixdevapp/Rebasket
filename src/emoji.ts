import { normalize, type Product } from './model'

/** « * » remplace une fin de mot, pour les déclinaisons du polonais. */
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
  // Les mêmes, en anglais et en polonais.
  ['🥔', 'potato|ziemniak*'], ['🍟', 'fries|frytk*'], ['🍠', 'sweet potato|batat*'], ['🥥', 'coconut milk|coconut|mleko kokosowe|kokos*'],
  ['🧻', 'toilet paper|paper towel|kitchen roll|tissue|papier toaletowy|recznik*|chusteczk*'], ['🍅', 'tomato sauce|tomato|pomidor*|koncentrat*'],
  ['🥜', 'peanut butter|peanut|nut|almond|hazelnut|maslo orzechowe|orzech*|orzeszk*|migdal*'], ['🍫', 'chocolate|cocoa|czekolad*|kakao'],
  ['🍪', 'ciastk*|ciasteczk*|cake|ciasto'], ['🧃', 'juice|sok|soki'], ['🍦', 'ice cream|lody'], ['🍌', 'banana|banan*'], ['🍎', 'apple|jablk*|jablek'],
  ['🍐', 'pear|gruszk*'], ['🍊', 'pomarancz*|mandarynk*|klementynk*'], ['🍋', 'lemon|lime|cytryn*|limonk*'],
  ['🍓', 'strawberry|strawberries|raspberry|raspberries|truskaw*|malin*'], ['🍇', 'grape|winogron*'], ['🍍', 'pineapple|ananas*'], ['🥭', 'mango*'],
  ['🍑', 'peach|apricot|brzoskwin*|morel*|nektaryn*'], ['🍒', 'cherry|cherries|czeresni*|wisni*'], ['🍉', 'watermelon|arbuz*'],
  ['🥑', 'avocado|awokado'], ['🥬', 'lettuce|salad|spinach|cabbage|leek|salat*|szpinak*|kapust*|por|pory'], ['🥕', 'carrot|marchew*'],
  ['🥒', 'cucumber|zucchini|gherkin|pickle|ogorek|ogork*|cukini*'], ['🍆', 'eggplant|baklazan*'], ['🌶️', 'pepper|chilli|chili|papryk*'],
  ['🧅', 'onion|shallot|cebul*|szalotk*'], ['🧄', 'garlic|czosnek|czosnku'], ['🍄', 'mushroom|pieczark*|grzyb*'], ['🥦', 'broccoli|brokul*'],
  ['🌽', 'corn|sweetcorn|kukurydz*'], ['🌿', 'parsley|basil|mint|coriander|cilantro|herb|pietruszk*|bazyli*|miet*|koperek'],
  ['🍗', 'chicken|turkey|kurczak*|indyk*'], ['🥓', 'boczek|boczku'], ['🍖', 'ham|pork|szynk*|wieprz*|schab*'],
  ['🥩', 'beef|meat|veal|lamb|mieso|miesa|wolow*|cielec*'], ['🌭', 'sausage|kielbas*|parowk*'], ['🦐', 'shrimp|prawn|krewetk*'],
  ['🐟', 'fish|salmon|tuna|cod|ryba|ryby|losos*|tunczyk*|dorsz*|sledz*'], ['🥛', 'milk|cream|mleko|mleka|smietan*|kefir*'], ['🥚', 'egg|jaj*'],
  ['🧈', 'butter|margarine|maslo|masla|margaryn*'], ['🍶', 'yogurt|yoghurt|jogurt*'], ['🧀', 'cheese|ser|sera|sery|serek|serki|twarog*'],
  ['🥖', 'bagietk*'], ['🥐', 'pastry|pastries|rogal*'], ['🍞', 'bread|bun|bagel|toast|chleb*|bulk*'], ['🍝', 'pasta|noodle|makaron*'],
  ['🍚', 'rice|ryz|ryzu|kasz*'], ['🥫', 'bean|lentil|chickpea|sos|sosy|fasol*|soczewic*|ciecierzyc*|konserw*'], ['🍲', 'soup|zup*'],
  ['🫒', 'oil|olej*|oliw*'], ['🧂', 'salt|black pepper|spice|sol|soli|pieprz*|przypraw*'], ['🍯', 'honey|miod|miodu'],
  ['🥣', 'cereal|oats|oatmeal|platki'], ['🍬', 'candy|candies|sweets|sugar|cukier|cukru|cukierk*'], ['🌾', 'flour|maka|maki'],
  ['☕', 'coffee|kawa|kawy'], ['🍵', 'tea|herbat*'], ['💧', 'water|woda|wody'], ['🍺', 'beer|cider|piwo|piwa'], ['🍷', 'wine|wino|wina'],
  ['🥤', 'cola|lemonade|napoj*|syrop|lemoniad*'], ['🪥', 'toothpaste|toothbrush|pasta do zebow|szczoteczk*'],
  ['🧴', 'shampoo|shower gel|deodorant|sunscreen|szampon*|zel pod prysznic|dezodorant*|krem do'], ['🧼', 'soap|washing up liquid|mydlo|mydla|plyn'],
  ['🧽', 'sponge|gabk*'], ['🧺', 'laundry|detergent|washing powder|proszek do prania'], ['🗑️', 'bin bag|trash bag|garbage bag|worki na smieci'],
  ['🔋', 'battery|batteries|bateri*'], ['💡', 'light bulb|zarowk*'], ['🕯️', 'candle|swieczk*'], ['👶', 'diaper|nappy|nappies|pieluch*'],
  ['🐾', 'cat food|dog food|cat litter|karma|zwirek'], ['💐', 'flower|kwiat*'],
]

const SECTIONS: Record<string, string> = {
  'fruits-legumes': '🥕', boucherie: '🥩', frais: '🥛', boulangerie: '🥖', 'epicerie-salee': '🥫', 'epicerie-sucree': '🍪',
  boissons: '🥤', surgeles: '❄️', hygiene: '🧴', maison: '🧹',
}

const PATTERNS = NAMES.flatMap(([emoji, words]) => words.split('|').map((word) => ({ emoji, word })))
  // Le nom le plus précis gagne : « pomme de terre » avant « pomme ».
  .sort((a, b) => b.word.length - a.word.length)
  .map(({ emoji, word }) => ({ emoji, pattern: new RegExp(`\\b${word.replace(/ /g, '[sx]? ').replace('*', '[a-z]*')}(es|[sx])?\\b`) }))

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
