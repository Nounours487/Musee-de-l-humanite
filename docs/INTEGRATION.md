# Guide d'intégration du contenu

## 1. Réussites (200)
Fichier : `src/data/achievements.ts`. Remplacer la valeur de `ACHIEVEMENTS` par la liste réelle,
**dans l'ordre des salles** : les entrées 1 à 5 vont en salle 1, 6 à 10 en salle 2, etc.

```ts
{
  id: 'a-001',
  title: 'Premier smartphone tactile',
  shortName: 'Smartphone',      // mot utilisé pour l'anagramme
  year: 2007,
  category: 'Numérique',        // Santé | Espace | Climat | Numérique | Énergie | Transport | Société | Science
  description: '…',
  image: 'assets/achievements/a-001.webp',   // optionnel
  quiz: { question: '…', choices: ['A', 'B', 'C', 'D'], answer: 2 },  // optionnel
}
```
- **Images** : à déposer dans `public/assets/achievements/`. Sans image, un visuel placeholder est généré.
- **Quiz** : sans champ `quiz`, une question est générée automatiquement (année, domaine…).
- **Intrus** : l'événement fictif de chaque salle est généré dans `makeFakeEvent` ; on peut le remplacer par une liste écrite à la main.
- **Noms des salles** : tableau `THEMES` dans `src/data/rooms.ts`.

## 2. Boss
Fichier : `src/data/bosses.ts`. Pour chaque boss : `name`, `hp`, `speed`, `patterns`
(`radial`, `aimed`, `spiral`, `charge`, `rain`), `attackDelay`, `rewardPtc`, `unlockCosmetic`
et `sprite: 'assets/bosses/boss-1.png'` (image à fond transparent déposée dans `public/assets/bosses/`).

## 3. Casino
1. Créer `src/casino/monJeu.ts` qui exporte un objet `CasinoGame` (voir `slotMachine.ts`).
2. Le placer dans `CASINO_GAMES` (`src/casino/registry.ts`), à la place d'un emplacement « bientôt ».
Un jeu reçoit `{ store, ui }` : `store.spendPtc(n)`, `store.data.ptc += gain; store.save()`, `ui.openModal(...)`.

## 4. Boutique et cosmétiques
- Objets : `src/data/shopItems.ts`. Un nouvel objet va dans l'inventaire (`store.itemCount(id)` / `store.useItem(id)`), et son effet se code là où il s'applique.
- Cosmétiques : `src/data/cosmetics.ts` (sweat recoloré ou aura ; déblocage gratuit, en PTC ou par un boss).

## 5. Ordre des mécaniques
`MECHANIC_ORDER` dans `src/data/progression.ts`. Pour ajouter une mécanique : créer un fichier dans `src/mechanics/`
qui implémente l'interface `Mechanic` (`types.ts`), puis l'enregistrer dans `registry.ts`.

## 6. Personnage
Les planches sources sont dans `docs/references/player_*.webp`. Pour régénérer l'atlas : `npm run atlas`.
