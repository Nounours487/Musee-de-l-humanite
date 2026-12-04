import '@fontsource-variable/nunito';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import { Game } from './world/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);
// Les polices doivent être chargées avant de dessiner les textes des textures (enseignes, étiquettes).
Promise.all(['600 32px Fredoka', '500 32px Fredoka', '400 16px "Nunito Variable"', '700 16px "Nunito Variable"'].map((f) => document.fonts.load(f).catch(() => null)))
  .then(() => game.start()).catch((e) => {
  console.error(e);
  document.getElementById('hud')!.textContent = `Erreur de chargement : ${String(e)}`;
});
(window as unknown as { game: Game }).game = game;
