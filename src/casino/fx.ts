/**
 * Retours visuels du casino, communs aux 5 jeux :
 *  - gain : pluie de pièces + gros "+X PTC" doré qui rebondit
 *  - perte : flash rouge + secousse de la fenêtre + "-X PTC"
 */
function layer(): HTMLElement {
  let el = document.getElementById('casino-fx');
  if (!el) {
    el = document.createElement('div');
    el.id = 'casino-fx';
    document.body.appendChild(el);
  }
  return el;
}

export function winFx(amount: number, big = false) {
  const root = layer();
  const box = document.createElement('div');
  box.className = 'cfx-win' + (big ? ' big' : '');
  box.innerHTML = `<div class="cfx-amount">+${amount} PTC</div><div class="cfx-label">${big ? 'JACKPOT !' : 'GAGNÉ !'}</div>`;
  root.appendChild(box);
  const n = big ? 46 : 26;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'cfx-coin';
    c.textContent = Math.random() < 0.25 ? '💎' : '🪙';
    const a = Math.random() * Math.PI * 2;
    const d = 140 + Math.random() * (big ? 320 : 220);
    c.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    c.style.setProperty('--dy', `${Math.sin(a) * d * 0.7 - 60}px`);
    c.style.setProperty('--r', `${(Math.random() * 2 - 1) * 540}deg`);
    c.style.animationDelay = `${Math.random() * 0.15}s`;
    root.appendChild(c);
    setTimeout(() => c.remove(), 1600);
  }
  document.querySelector('.modal')?.classList.add('cfx-glow');
  setTimeout(() => document.querySelector('.modal')?.classList.remove('cfx-glow'), 900);
  setTimeout(() => box.remove(), 1700);
}

export function loseFx(amount?: number) {
  const root = layer();
  const flash = document.createElement('div');
  flash.className = 'cfx-lose';
  if (amount) flash.innerHTML = `<div class="cfx-amount">-${amount} PTC</div>`;
  root.appendChild(flash);
  const modal = document.querySelector('.modal');
  modal?.classList.remove('cfx-shake');
  void (modal as HTMLElement | null)?.offsetWidth;
  modal?.classList.add('cfx-shake');
  setTimeout(() => { flash.remove(); modal?.classList.remove('cfx-shake'); }, 900);
}
