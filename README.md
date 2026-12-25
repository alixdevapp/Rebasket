# Rebasket

La liste de courses de la maison, à deux, sur téléphone.

**[Télécharger l'APK Android](telechargement)** · **[Ouvrir la version web](https://alixdevapp.github.io/Rebasket/)**

- **Liste** : ce qu'il reste à prendre, rangé par rayon ou par magasin.
- **Base** : ce qu'on achète chaque semaine. « Nouvelle semaine » la remet dans la liste.
- **Produits** : tout ce qu'on a déjà acheté, avec une note sur 5 et un commentaire.
- **Scanner** : le code-barres retrouve le produit dans [Open Food Facts](https://world.openfoodfacts.org), ou dans nos propres produits s'il est déjà connu.
- **Partage** : une liste commune, synchronisée en direct, utilisable sans réseau dans le magasin. Chacun a son profil, avec un prénom et un avatar, et la liste montre qui a ajouté quoi.
- **Plusieurs listes** : chacune a son nom, ses produits et ses personnes. On en change en touchant le nom en haut de l'écran.
- **Recettes** : on colle une liste d’ingrédients, et chaque ligne devient un produit avec sa quantité.
- **Repas** : on enregistre ses plats habituels, et un appui met tous leurs ingrédients dans la liste.
- **Prix** : on note les prix, et l'app estime le total de la liste et du caddie.
- **Paquet vide** : on le scanne pour remettre le produit dans la liste.
- **Cartes de fidélité** : elles s'affichent en grand à la caisse, et restent sur le téléphone.
- **Mode magasin** : gros caractères et écran allumé pendant les courses. À plusieurs, « Je m’en occupe » réserve un produit ou un rayon, pour ne rien prendre en double.
- **Sauvegarde** : toutes les listes dans un fichier, à restaurer sur n'importe quel téléphone.
- **Widget et notifications** (APK) : la liste sur l'écran d'accueil, et un message quand quelqu'un ajoute un produit. Android regarde environ tous les quarts d'heure.
- **Trois langues** : français, anglais et polonais, au choix sur chaque téléphone. Les textes sont dans `src/i18n/`, et ceux du widget dans `android/app/src/main/res/values*/`.

## Mise en service

### 1. Firebase, pour le partage

Dans la [console Firebase](https://console.firebase.google.com), avec le plan gratuit Spark :

1. Créer un projet.
2. **Firestore Database** : créer une base en mode production, dans une région européenne.
3. **Firestore Database > Règles** : coller le contenu de [`firestore.rules`](firestore.rules) et publier.
4. **Authentication > Mode de connexion** : activer « Anonyme ».
5. **Paramètres du projet > Vos applications** : ajouter une application web et copier `firebaseConfig` dans [`src/firebase-config.ts`](src/firebase-config.ts).

Cette configuration n'est pas secrète. Les données sont protégées par les règles et par le code de la liste : 20 caractères aléatoires, que seules les personnes invitées connaissent. Il ne faut donc pas publier ce code.

### 2. GitHub Pages, pour l'adresse de l'app

Avec un compte GitHub gratuit, Pages demande un dépôt public.

1. **Settings > General > Change visibility** : rendre le dépôt public.
2. **Settings > Pages > Source** : choisir « GitHub Actions ».
3. **Actions > Mettre en ligne > Run workflow**. Ensuite, chaque changement sur `main` est publié tout seul.

### 3. Sur les téléphones

Ouvrir l'adresse dans Chrome, puis menu **⋮ > Ajouter à l'écran d'accueil**. L'un crée la liste dans **Partage** et envoie l'invitation à l'autre.

## APK Android

L'APK contient l'app entière et utilise la même liste partagée que le site. Il faut Java 21 et le SDK Android 36.

```sh
npm run build && npx cap sync android
cd android && REBASKET_KEYSTORE_PROPERTIES=/chemin/keystore.properties ./gradlew assembleRelease
```

### Publier une nouvelle version

À chaque démarrage, l'APK lit `telechargement/version.json` sur le site et propose la version plus récente. Pour en publier une :

1. Augmenter `version` dans `package.json`, puis fabriquer l'APK.
2. Remplacer l'APK du dossier `telechargement`, et mettre à jour `version.json` : numéro, nom du fichier, et nouveautés à afficher.
3. Envoyer sur `main` : GitHub Pages publie le site et l'APK ensemble.
4. Pour l'afficher aussi dans les [releases](https://github.com/alixdevapp/Rebasket/releases) : **Actions > Publier la release > Run workflow**.

Les données restent en place tant que `appId` et la clé de signature ne changent pas.

La clé de signature ne doit jamais être dans ce dépôt. Sans elle, une mise à jour ne peut pas s'installer par-dessus l'app existante.

## Développement

```sh
npm install
npm run dev
npm test            # règles de la liste, rayons, codes-barres
npm run test:e2e    # parcours sur un écran de téléphone, caméra simulée
npm run test:sync   # deux téléphones contre l'émulateur Firebase (Java 21)
```

Les tests de navigateur demandent `npx playwright install chromium`.
