import { Game } from './world/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);
game.start().catch((e) => {
  console.error(e);
  document.getElementById('hud')!.textContent = `Erreur de chargement : ${String(e)}`;
});
(window as unknown as { game: Game }).game = game;
