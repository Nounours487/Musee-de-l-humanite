import { audio } from '../core/audio';
import { h } from './dom';

export interface ModalHandle {
  el: HTMLElement;
  body: HTMLElement;
  close(): void;
}

export interface ModalOptions {
  title: string;
  body?: HTMLElement;
  closable?: boolean;
  wide?: boolean;
  className?: string;
  onClose?: () => void;
}

export class UI {
  private hud = document.getElementById('hud')!;
  private promptEl = document.getElementById('prompt')!;
  private toasts = document.getElementById('toasts')!;
  private modalRoot = document.getElementById('modal-root')!;
  private fadeEl = document.getElementById('fade')!;
  private stack: { handle: ModalHandle; closable: boolean }[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.stack.length) {
        const top = this.stack[this.stack.length - 1];
        if (top.closable) {
          e.stopImmediatePropagation();
          top.handle.close();
        }
      }
    }, true);
  }

  /** Ferme toutes les fenêtres ouvertes (ex. : téléportation par code secret). */
  closeAll(): void {
    [...this.stack].reverse().forEach((s) => s.handle.close());
  }

  isModalOpen(): boolean {
    return this.stack.length > 0;
  }

  setHud(html: string): void {
    this.hud.innerHTML = html;
  }

  showPrompt(text: string, x: number, y: number): void {
    this.promptEl.textContent = text;
    this.promptEl.classList.remove('hidden');
    this.promptEl.style.left = `${x}px`;
    this.promptEl.style.top = `${y}px`;
  }

  hidePrompt(): void {
    this.promptEl.classList.add('hidden');
  }

  toast(text: string, kind: 'info' | 'good' | 'bad' = 'info'): void {
    const t = h('div', { class: `toast ${kind}`, text });
    this.toasts.append(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2700);
  }

  openModal(opts: ModalOptions): ModalHandle {
    const body = opts.body ?? h('div');
    body.classList.add('modal-body');
    const closeBtn = opts.closable !== false
      ? h('button', { class: 'modal-x', title: 'Fermer (Échap)', text: '✕' })
      : null;
    const box = h('div', { class: `modal ${opts.wide ? 'wide' : ''} ${opts.className ?? ''}` },
      h('div', { class: 'modal-title', text: opts.title }, closeBtn), body);
    const overlay = h('div', { class: 'overlay' }, box);
    this.modalRoot.append(overlay);
    let closed = false;
    const handle: ModalHandle = {
      el: box,
      body,
      close: () => {
        if (closed) return;
        closed = true;
        overlay.remove();
        this.stack = this.stack.filter((s) => s.handle !== handle);
        opts.onClose?.();
      },
    };
    closeBtn?.addEventListener('click', () => { audio.sfx('click'); handle.close(); });
    this.stack.push({ handle, closable: opts.closable !== false });
    return handle;
  }

  alert(title: string, message: string, button = 'OK'): Promise<void> {
    return new Promise((resolve) => {
      const btn = h('button', { class: 'btn primary', text: button });
      const m = this.openModal({ title, body: h('div', {}, h('p', { html: message }), h('div', { class: 'row end' }, btn)), onClose: () => resolve() });
      btn.addEventListener('click', () => { audio.sfx('click'); m.close(); });
      setTimeout(() => btn.focus(), 30);
    });
  }

  choice<T>(title: string, message: string, options: { label: string; value: T; primary?: boolean }[], closable = true, cancelValue?: T): Promise<T> {
    return new Promise((resolve) => {
      let done = false;
      const row = h('div', { class: 'row end' });
      const m = this.openModal({
        title, closable,
        body: h('div', {}, h('p', { html: message }), row),
        onClose: () => { if (!done) resolve(cancelValue as T); },
      });
      for (const o of options) {
        row.append(h('button', {
          class: `btn ${o.primary ? 'primary' : ''}`, text: o.label,
          onclick: () => { audio.sfx('click'); done = true; m.close(); resolve(o.value); },
        }));
      }
    });
  }

  async fade(mid: () => void | Promise<void>): Promise<void> {
    this.fadeEl.classList.add('on');
    await new Promise((r) => setTimeout(r, 330));
    await mid();
    this.fadeEl.classList.remove('on');
  }
}
