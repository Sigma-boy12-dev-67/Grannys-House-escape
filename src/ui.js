// Thin wrapper around the HUD elements declared in index.html
export class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      overlay: $('overlay'),
      title: $('overlay-title'),
      text: $('overlay-text'),
      start: $('start-btn'),
      prompt: $('prompt'),
      loc: $('location'),
      objective: $('objective'),
      keys: $('keys'),
      stamina: $('stamina-fill'),
      toast: $('toast'),
      note: $('note'),
      noteText: $('note-text'),
      vignette: $('vignette'),
      end: $('end'),
      endTitle: $('end-title'),
      endText: $('end-text'),
      retry: $('retry-btn')
    };
    this.noteOpen = false;
    this._prompt = null;
    this._loc = '';
    this._toastTimer = null;
    this.el.retry.addEventListener('click', () => location.reload());
    this.setKeys(0, 0);
  }

  setPrompt(text) {
    if (text === this._prompt) return;
    this._prompt = text;
    this.el.prompt.textContent = text ? `[E] ${text}` : '';
    this.el.prompt.style.opacity = text ? 1 : 0;
  }

  setLocation(text) {
    if (text === this._loc) return;
    this._loc = text;
    this.el.loc.textContent = text;
  }

  setObjective(text) {
    if (text === this._obj) return;
    this._obj = text;
    this.el.objective.textContent = text;
    this.el.objective.style.opacity = text ? 1 : 0;
  }

  // held = keys in pocket, used = locks already opened. Always shows 3 slots.
  setKeys(held, used) {
    let html = '';
    for (let i = 0; i < 3; i++) {
      const cls = i < used ? 'used' : i < used + held ? 'held' : '';
      html += `<div class="key ${cls}"></div>`;
    }
    this.el.keys.innerHTML = html;
  }

  setStamina(frac, exhausted) {
    this.el.stamina.style.width = `${Math.round(frac * 100)}%`;
    this.el.stamina.classList.toggle('low', exhausted || frac < 0.2);
  }

  toast(msg, ms = 2800) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), ms);
  }

  showNote(text) {
    this.el.noteText.textContent = text;
    this.el.note.classList.add('show');
    this.noteOpen = true;
  }

  hideNote() {
    this.el.note.classList.remove('show');
    this.noteOpen = false;
  }

  setDanger(d) {
    this.el.vignette.style.opacity = String(Math.min(1, Math.max(0, d)));
  }

  showPause(show, title = 'Paused', text = 'Click to get back in. She is still out there.') {
    this.el.overlay.style.display = show ? 'flex' : 'none';
    if (show) {
      this.el.title.textContent = title;
      this.el.text.textContent = text;
      this.el.start.textContent = 'Click to continue';
    }
  }

  showEnd(win) {
    this.el.overlay.style.display = 'none';
    this.hideNote();
    this.el.end.style.display = 'flex';
    this.el.endTitle.textContent = win ? 'You escaped!' : 'Granny got you...';
    this.el.endTitle.style.color = win ? '#3fbf6a' : '#c9382f';
    this.el.endText.textContent = win
      ? 'The cold night air has never felt so good. Granny will have to bake her cookies alone.'
      : 'Everything goes dark. Somewhere, a kettle whistles.';
  }
}
