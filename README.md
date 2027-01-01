# TotalParty

Jeux de soirée sur la télé (Action ou vérité, Tu préfères, Qui est le plus susceptible, Je n'ai jamais), avec le téléphone comme télécommande. De 2 à 12 joueurs.

## Essayer chez soi

```
npm install
npm run dev
```

Ouvre l'adresse `http://localhost:5173` sur le PC : c'est l'écran de la télé. Scanne le QR code avec un téléphone connecté au même Wi-Fi. Si Windows demande une autorisation réseau, accepte pour les réseaux privés.

`#tele` ou `#tel` à la fin de l'adresse force le rôle de l'écran.

## Mettre en ligne

1. Sur https://console.firebase.google.com, crée un projet (offre gratuite Spark, sans Analytics).
2. Ouvre **Realtime Database**, crée la base en Belgique (`europe-west1`), en mode verrouillé.
3. Onglet **Règles** : colle le contenu de `database.rules.json`, puis publie.
4. Paramètres du projet, **Tes applications**, icône Web : enregistre l'appli et copie l'objet `firebaseConfig` dans `src/firebase-config.js`, à la place de `null`. Vérifie qu'il contient bien `databaseURL`.
5. Envoie le code sur la branche `main` d'un dépôt GitHub public. Dans **Settings > Pages**, choisis **GitHub Actions** comme source.

## Modifier le jeu

- Questions, actions et gages : `src/contenu.js`, suite et duels : `src/contenu-suite.js`
- « Tu préfères » : `src/preferes.js` et `src/preferes-suite.js`
- « Qui est le plus susceptible » : `src/susceptible.js` et `src/susceptible-suite.js`
- « Je n'ai jamais » : `src/jamais.js`
- Thèmes Soirées, Voyages, Bouffe et Boulot, tous jeux confondus : `src/themes-plus.js`
- Questions en plus des autres thèmes, tous jeux confondus : `src/supplement.js`
- Réglages de l'hôte et valeurs de départ : `REGLAGES` dans `src/engine.js`
- Règles : `src/engine.js` (tests : `npm test`)
- Personnages : `src/avatars.js`
- Écrans : `src/tele.js` et `src/tel.js` (styles dans les `.css` du même nom, communs dans `src/style.css`)
- Icônes des jeux et confettis : `src/icones.js`, `src/confettis.js`
- Réseau : `src/net/` (Firebase en ligne, `relais-plugin.js` en local)

La télé fait autorité : elle reçoit les actions des téléphones, applique les règles et renvoie l'état.
