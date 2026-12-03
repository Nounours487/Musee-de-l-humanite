# 🏛️ Musée des Réussites de l'Humanité (2006–2046)

Jeu web en **3D isométrique** (Three.js) réalisé pour la **Nuit de l'Info 2026**.
Vos souvenirs du futur s'effacent : traversez les 40 salles du musée, inspectez les 200 réussites de l'Humanité, relevez les épreuves des portes et battez les gardiens.

## Lancer le jeu

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` produit une version statique dans `dist/`. `npm test` lance les tests de progression.
Le workflow `.github/workflows/deploy.yml` déploie le jeu sur GitHub Pages à chaque push sur `main` ou `dev` (il faut d'abord activer Pages avec la source « GitHub Actions » dans les réglages du dépôt).

## Commandes (PC)

| Touche | Action |
|---|---|
| **Z Q S D** | se déplacer |
| **E** | inspecter / interagir |
| **Flèches** | tirer (boss) |
| **T** | Boussole à cartes (aile Collecte) |
| **M** | musique on/off |
| **Échap** | menu / fermer |

## Déroulement

- **Hall (Hub)** : point d'apparition. Armoire = **vestiaire** (cosmétiques), grande porte = lancer/reprendre la visite, petite porte = mémo des commandes.
- **40 salles**, 5 réussites chacune, regroupées en **8 ailes de 5 salles**. Chaque aile a sa mécanique et commence par un **checkpoint**. Un échec renvoie au dernier checkpoint.
- **Boss toutes les 10 salles** (arène séparée, combat façon *The Binding of Isaac*, une seule phase), puis **casino** et **boutique**.
- **PTC (Pleutre-Coins)** : +1 par réussite inspectée (la première fois), +5 par porte franchie, une récompense par boss, et le casino.

### Les 8 mécaniques (ordre modifiable dans `src/data/progression.ts`)
1. **Deckbuilder** : les réussites inspectées deviennent des cartes, duel contre « La Porte » (combos par domaine et par décennie).
2. **Intrus** : trouver l'événement qui n'a jamais eu lieu.
3. **Quiz** sur une réussite de la salle.
4. **Memory** des réussites de la salle.
5. **Datation rétroactive** : retrouver l'année d'une réussite déjà croisée (curseur, ±1 an).
6. **Exploration & Collecte** : 1 carte cachée par salle, les 5 cartes ouvrent la dernière porte.
7. **Anagramme** du nom d'une réussite (3 essais).
8. **Simon** sur les 5 réussites de la salle, avec des notes, séquence de 4 à 8.

## Architecture

```
src/
  core/       input (ZQSD), state (sauvegarde localStorage), audio WebAudio, rng déterministe
  data/       achievements (placeholder), rooms, progression, bosses, shopItems, cosmetics
  render/     engine (caméra iso, rendu pixel), roomBuilder (murs, portes, bancs…), player (sprite), textures
  world/      game (boucle, scènes), scenes (Hub, salle, casino, boutique)
  mechanics/  une mécanique par fichier + registry.ts
  boss/       arène de boss
  casino/     interface CasinoGame + registry (emplacements prêts à brancher)
  ui/         fenêtres, vestiaire, boutique, fiche de réussite
tools/        build_player_atlas.py (découpe des planches du personnage)
docs/         images de référence + INTEGRATION.md
```

L'intégration des vraies données (réussites, images, boss, jeux de casino) est décrite dans [docs/INTEGRATION.md](docs/INTEGRATION.md).
