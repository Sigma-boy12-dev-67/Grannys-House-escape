import { ADMIN_PASSWORD_HASH } from './adminConfig.js';
import { passwordHash } from './hash.js';

const SESSION_KEY = 'granny-admin-session';

// Password-protected admin panel. Open it with the ` key (under Esc) or F2.
export class Admin {
  constructor({ onOpen, onClose, onSafe, onGuide }) {
    this.cb = { onOpen, onClose, onSafe, onGuide };
    this.open = false;
    this.authed = false;
    this.safe = false;
    this.guideOn = true;
    this.fails = 0;
    this.lockUntil = 0;
    try {
      this.authed = sessionStorage.getItem(SESSION_KEY) === ADMIN_PASSWORD_HASH;
    } catch (e) {
      /* storage unavailable - fine */
    }

    const root = document.createElement('div');
    root.id = 'admin';
    root.innerHTML = `
      <div class="admin-box">
        <h2>Admin panel</h2>
        <div id="admin-login">
          <p>Enter the admin password.</p>
          <input id="admin-pass" type="password" autocomplete="off" spellcheck="false" />
          <button id="admin-login-btn">Unlock</button>
          <p id="admin-error"></p>
        </div>
        <div id="admin-main">
          <label class="admin-row">
            <input type="checkbox" id="admin-safe" />
            <span><b>Granny is safe</b><br /><small>She stops attacking, turns into a ghost, and you can walk through her.</small></span>
          </label>
          <label class="admin-row">
            <input type="checkbox" id="admin-guide" checked />
            <span><b>Guide line</b><br /><small>Glowing arrows to the next step (G key also toggles it).</small></span>
          </label>
          <button id="admin-logout">Log out</button>
        </div>
        <button id="admin-close">Close panel</button>
      </div>`;
    document.body.appendChild(root);
    this.root = root;

    const q = (s) => root.querySelector(s);
    this.el = {
      login: q('#admin-login'),
      main: q('#admin-main'),
      pass: q('#admin-pass'),
      error: q('#admin-error'),
      safe: q('#admin-safe'),
      guide: q('#admin-guide')
    };

    q('#admin-login-btn').addEventListener('click', () => this.login());
    q('#admin-logout').addEventListener('click', () => this.logout());
    q('#admin-close').addEventListener('click', () => this.close());
    this.el.safe.addEventListener('change', () => {
      this.safe = this.el.safe.checked;
      this.cb.onSafe(this.safe);
    });
    this.el.guide.addEventListener('change', () => {
      this.guideOn = this.el.guide.checked;
      this.cb.onGuide(this.guideOn);
    });

    // Keep typing in the panel away from the game's key handlers.
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      const inPassword = e.target === this.el.pass;
      if (e.code === 'Escape' || e.code === 'F2' || (e.code === 'Backquote' && !inPassword)) {
        e.preventDefault();
        this.close();
      } else if (e.code === 'Enter' && inPassword) {
        this.login();
      }
    });
  }

  toggle() {
    if (this.open) this.close();
    else this.show();
  }

  show() {
    this.open = true;
    this.root.classList.add('show');
    this.render();
    this.cb.onOpen();
    if (!this.authed) setTimeout(() => this.el.pass.focus(), 0);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('show');
    this.el.pass.value = '';
    this.el.error.textContent = '';
    this.cb.onClose();
  }

  // Called when the guide is toggled from the keyboard so the checkbox stays in sync.
  syncGuide(on) {
    this.guideOn = on;
    this.el.guide.checked = on;
  }

  render() {
    this.el.login.style.display = this.authed ? 'none' : 'block';
    this.el.main.style.display = this.authed ? 'block' : 'none';
    this.el.safe.checked = this.safe;
    this.el.guide.checked = this.guideOn;
  }

  login() {
    const now = Date.now();
    if (now < this.lockUntil) {
      this.el.error.textContent = `Too many tries. Wait ${Math.ceil((this.lockUntil - now) / 1000)}s.`;
      return;
    }
    const ok = passwordHash(this.el.pass.value) === ADMIN_PASSWORD_HASH;
    this.el.pass.value = '';
    if (ok) {
      this.authed = true;
      this.fails = 0;
      this.el.error.textContent = '';
      try {
        sessionStorage.setItem(SESSION_KEY, ADMIN_PASSWORD_HASH);
      } catch (e) {
        /* ignore */
      }
      this.render();
    } else {
      this.fails++;
      this.el.error.textContent = 'Wrong password.';
      if (this.fails >= 3) {
        this.fails = 0;
        this.lockUntil = now + 10000;
        this.el.error.textContent = 'Wrong password. Locked for 10 seconds.';
      }
    }
  }

  logout() {
    this.authed = false;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {
      /* ignore */
    }
    this.render();
    setTimeout(() => this.el.pass.focus(), 0);
  }
}
