import * as THREE from 'three';
import { audio } from '../core/audio';
import type { MechanicId } from '../data/progression';
import { BILLBOARD_Y } from '../render/engine';
import { h } from '../ui/dom';
import type { UI } from '../ui/ui';

/** Mascotte du musée : le pingouin de Kernel Panic Systems. */
export const PENGUIN_NAME = 'Kernel, le pingouin';
const IMG = () => import.meta.env.BASE_URL + 'assets/pingouin.png';

/** Billboard du pingouin (avec petit rebond). */
export function penguinMesh(x: number, z: number): { group: THREE.Group; update: (t: number) => void } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const tex = new THREE.TextureLoader().load(IMG());
  tex.colorSpace = THREE.SRGBColorSpace;
  const H = 1.25;
  const bill = new THREE.Group();
  bill.rotation.y = Math.PI / 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.76, H * BILLBOARD_Y),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  mesh.position.y = (H * BILLBOARD_Y) / 2 + 0.05;
  bill.add(mesh);
  group.add(bill);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);
  // bulle « ! »
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, 15, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c22'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.fillText('!', 16, 23);
  const bt = new THREE.CanvasTexture(c);
  bt.magFilter = THREE.NearestFilter;
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, depthTest: false }));
  bubble.scale.set(0.45, 0.45, 1);
  bubble.position.y = H * BILLBOARD_Y + 0.4;
  group.add(bubble);
  return {
    group,
    update: (t) => {
      mesh.position.y = (H * BILLBOARD_Y) / 2 + 0.05 + Math.abs(Math.sin(t * 2.2)) * 0.08;
      bubble.position.y = H * BILLBOARD_Y + 0.4 + Math.sin(t * 3) * 0.06;
    },
  };
}

/** Fenêtre de dialogue : pages de texte avec le portrait du pingouin. */
export function penguinSay(ui: UI, pages: string[], title = PENGUIN_NAME): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const text = h('div', { class: 'penguin-text' });
    const next = h('button', { class: 'btn primary' }) as HTMLButtonElement;
    const counter = h('span', { class: 'muted small' });
    const body = h('div', { class: 'penguin-dialog' },
      h('img', { class: 'penguin-portrait', src: IMG(), alt: '' }),
      h('div', { class: 'penguin-col' }, text, h('div', { class: 'row end' }, counter, next)));
    const m = ui.openModal({ title: `🐧 ${title}`, body, className: 'penguin', onClose: () => resolve() });
    const show = () => {
      text.innerHTML = pages[i];
      counter.textContent = pages.length > 1 ? `${i + 1} / ${pages.length}` : '';
      next.textContent = i < pages.length - 1 ? 'Suivant ▶' : 'Compris !';
    };
    next.addEventListener('click', () => {
      audio.sfx('click');
      if (i < pages.length - 1) { i++; show(); } else m.close();
    });
    show();
    setTimeout(() => next.focus(), 30);
  });
}

/** Les 10 sujets de conversation du Hall. */
export const TOPICS: { label: string; pages: string[] }[] = [
  { label: '🏛️ Où suis-je ?', pages: [
    "Bienvenue au musée <b>« 40 niveaux de l'humanité »</b> ! Je suis Kernel, le pingouin de Kernel Panic Systems, et je serai votre guide.",
    "Ici sont exposées les plus belles réussites de l'Humanité, de <b>2006 à 2046</b>. Mais attention : vos souvenirs du futur s'effacent… Il va falloir les reconstruire, salle après salle !",
  ] },
  { label: '🎮 Les commandes', pages: [
    "<b>Z Q S D</b> pour vous déplacer, <b>E</b> pour inspecter une réussite ou interagir avec une porte.",
    "Contre les gardiens, tirez avec les <b>flèches</b>. <b>M</b> coupe la musique, <b>Échap</b> ouvre le menu. Dans l'aile Collecte, <b>T</b> utilise une Boussole à cartes.",
  ] },
  { label: '🕰️ Le voyage 2006–2046', pages: [
    "Le musée compte <b>41 salles</b>, une par année, de 2006 à 2046. Chaque salle expose <b>5 réussites</b> : 205 en tout !",
    "Le numéro de la salle et son année sont toujours affichés en haut à gauche. Jusqu'en 2026, c'est de l'Histoire… après, c'est l'avenir que nous imaginons ensemble.",
  ] },
  { label: '🌙 La Nuit de l\'Info 2026', pages: [
    "Ce musée a été construit pendant la <b>Nuit de l'Info 2026</b>, une nuit entière de code entre le coucher et le lever du soleil.",
    "C'est d'ailleurs la 20e édition ! Vous trouverez son souvenir exposé dans la salle de 2026… on raconte qu'une appli codée cette nuit-là a changé l'informatique.",
  ] },
  { label: '🧩 Les 8 épreuves', pages: [
    "Le musée est découpé en <b>8 ailes</b>. Chacune a sa propre épreuve pour ouvrir les portes :",
    "2006–2010 <b>Quiz</b> · 2011–2015 <b>Memory</b> · 2016–2020 <b>Anagramme</b> · 2021–2025 <b>Trouver l'erreur</b><br>2026–2030 <b>Trouver les cartes</b> · 2031–2035 <b>Simon</b> · 2036–2040 <b>Guess the Year</b> · 2041–2046 <b>Deckbuilder</b>.",
    "Pas d'inquiétude : je vous attendrai au début de chaque aile pour vous expliquer la nouvelle règle !",
  ] },
  { label: '🚩 Les checkpoints', pages: [
    "La première salle de chaque aile est un <b>checkpoint</b>. Si vous ratez une épreuve ou tombez face à un gardien, vous revenez au début de l'aile.",
    "Prenez votre temps : il n'y a aucun chronomètre. Votre progression est sauvegardée automatiquement.",
    "Envie de simplement visiter ? Activez le <b>mode libre</b> dans le menu (<b>Échap</b>) : à chaque porte, vous choisirez entre relever le défi ou passer à la salle suivante. Même les gardiens peuvent être évités !",
  ] },
  { label: '👹 Les gardiens', pages: [
    "Quatre gardiens veulent effacer vos souvenirs. Ils vous attendent dans des arènes après les salles <b>10, 20, 30 et 41</b>.",
    "Edward Snowden et ses serveurs, Donald Trump sur son estrade dorée, un Hacker d'Anonymous qui veut détourner l'IA… et enfin le <b>Robot Chevalier</b>, champion d'une IA qui contrôle les robots.",
    "Esquivez leurs projectiles avec ZQSD, ripostez aux flèches. Leur barre de vie est en haut de l'écran.",
  ] },
  { label: '🪙 PTC, casino et boutique', pages: [
    "Les <b>PTC</b> (Pleutre-Coins) sont la monnaie du musée : +1 par réussite inspectée la première fois, +5 par porte franchie, et une belle récompense par gardien vaincu.",
    "Après chaque gardien : le <b>casino</b> pour tenter votre chance, puis la <b>boutique</b> : Passe-Épreuve, indices, cœurs bonus, double PTC…",
  ] },
  { label: '👕 Le vestiaire', pages: [
    "L'armoire du Hall, c'est le <b>vestiaire</b>. Changez la couleur de votre sweat ou ajoutez une aura.",
    "Certaines tenues sont gratuites, d'autres s'achètent en PTC, et les plus rares se débloquent en battant les gardiens !",
  ] },
  { label: '💡 Un conseil ?', pages: [
    "Inspectez <b>toutes</b> les réussites de chaque salle : elles rapportent des PTC et contiennent les réponses des épreuves.",
    "Et dans la dernière aile, chaque réussite inspectée devient une carte de votre deck. Un bon visiteur est un visiteur curieux !",
  ] },
];

/** Dialogue du Hall : choix parmi les 10 sujets. */
export function penguinTalk(ui: UI, onTopic?: (i: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const list = h('div', { class: 'choices topics' });
    const m = ui.openModal({
      title: `🐧 ${PENGUIN_NAME}`, className: 'penguin', wide: true,
      body: h('div', { class: 'penguin-dialog' },
        h('img', { class: 'penguin-portrait', src: IMG(), alt: '' }),
        h('div', { class: 'penguin-col' }, h('p', { html: 'De quoi voulez-vous parler ?' }), list)),
      onClose: () => resolve(),
    });
    for (const [i, t] of TOPICS.entries()) {
      list.append(h('button', {
        class: 'btn choice', text: t.label,
        onclick: async () => { audio.sfx('click'); await penguinSay(ui, t.pages); onTopic?.(i); },
      }));
    }
    void m;
  });
}

/** Explications du pingouin au checkpoint de chaque aile. */
export const MECHANIC_INTRO: Record<MechanicId, string[]> = {
  quiz: [
    "Bienvenue dans la première aile : <b>2006 à 2010</b> !",
    "Ici, chaque porte pose une <b>question</b> sur une réussite de la salle : retrouver une réussite à partir de sa description, ou dire laquelle est exposée ici.",
    "Inspectez bien les 5 présentoirs avec <b>E</b> avant de tenter la porte du fond. Une seule réponse possible : en cas d'erreur, retour au checkpoint !",
  ],
  memory: [
    "Nouvelle aile, nouvelle règle : <b>Memory</b> (2011–2015) !",
    "À la porte, des cartes retournées cachent les réussites de la salle. Retrouvez toutes les paires avant d'avoir fait trop d'erreurs.",
    "Plus vous avancez dans l'aile, moins vous avez droit à l'erreur. Retenez bien les images !",
  ],
  anagramme: [
    "Place à l'<b>Anagramme</b> (2016–2020) !",
    "La porte vous montre les lettres mélangées du nom d'une réussite de la salle. Remettez-les dans l'ordre : vous avez 3 essais.",
    "Astuce : les mots-clés des titres sont souvent la solution. Lisez attentivement les fiches !",
  ],
  intrus: [
    "Aile <b>Trouver l'erreur</b> (2021–2025) : méfiance !",
    "À chaque porte, plusieurs événements de l'année vous sont présentés… mais <b>l'un d'eux n'est jamais arrivé</b>. Désignez le faux souvenir !",
    "Si vous connaissez bien les 5 réussites exposées, l'intrus sautera aux yeux.",
  ],
  collecte: [
    "Aile <b>Trouver les cartes</b> (2026–2030) : on change tout !",
    "Pas d'épreuve aux portes : les 4 premières sont ouvertes. Mais dans chaque salle, une <b>carte</b> est cachée derrière l'une des 5 réussites.",
    "La dernière porte ne s'ouvrira qu'avec les <b>5 cartes</b>. Vous pouvez revenir en arrière par la porte d'entrée. Une Boussole à cartes (touche T) peut aider !",
  ],
  simon: [
    "Aile <b>Simon</b> (2031–2035) : ouvrez grand les yeux et les oreilles !",
    "La porte joue une séquence sur les 5 réussites de la salle, avec un son pour chacune. Reproduisez-la dans le même ordre.",
    "La séquence s'allonge à chaque salle de l'aile. Concentration !",
  ],
  datation: [
    "Aile <b>Guess the Year</b> (2036–2040) : la datation rétroactive !",
    "La porte vous montre une réussite <b>déjà croisée</b> dans le musée. Retrouvez son année avec le curseur.",
    "Vous avez droit à <b>±5 ans</b> d'erreur. Votre mémoire de toute la visite est mise à l'épreuve !",
  ],
  deckbuilder: [
    "Dernière aile : le <b>Deckbuilder</b> (2041–2046) ! « La Porte » défend les 6 dernières salles du musée.",
    "Chaque réussite que vous <b>inspectez</b> devient une carte, et vos 8 derniers souvenirs des ailes précédentes vous accompagnent.",
    "Enchaînez deux cartes du même domaine pour un <b>combo ×1,5</b>, trois de la même décennie pour <b>+6</b>. Et derrière la salle 41… le Robot Chevalier. Courage !",
  ],
};
