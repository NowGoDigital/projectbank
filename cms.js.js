/* ============================================
   CMS DAMARA - Content Management System
   Library inti untuk inline editing
   ============================================ */

(function() {
  'use strict';

  // ===== KONFIGURASI =====
  const CONFIG = {
    // Kredensial default (untuk production, gunakan backend)
    ADMIN_USER: 'admin',
    ADMIN_PASS_HASH: 'damara2026', // simple hash - ganti dengan bcrypt di production
    STORAGE_KEY: 'cms_damara_data',
    AUTH_KEY: 'cms_damara_auth',
    VERSION: '1.0.0'
  };

  // ===== STATE =====
  const state = {
    isAdmin: false,
    currentPage: window.location.pathname.split('/').pop() || 'index.html',
    data: {},
    originalContent: {}
  };

  // ===== UTILITIES =====
  const utils = {
    // Simple hash (untuk demo - gunakan bcrypt di production)
    simpleHash(str) {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return Math.abs(hash).toString(36);
    },

    // Load data dari localStorage
    loadData() {
      try {
        const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (e) {
        console.error('CMS: Error loading data', e);
        return {};
      }
    },

    // Save data ke localStorage
    saveData(data) {
      try {
        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(data));
        return true;
      } catch (e) {
        console.error('CMS: Error saving data', e);
        return false;
      }
    },

    // Check auth status
    checkAuth() {
      const auth = localStorage.getItem(CONFIG.AUTH_KEY);
      if (!auth) return false;
      try {
        const data = JSON.parse(auth);
        // Session expire setelah 8 jam
        if (Date.now() - data.timestamp > 8 * 60 * 60 * 1000) {
          localStorage.removeItem(CONFIG.AUTH_KEY);
          return false;
        }
        return data.user === CONFIG.ADMIN_USER;
      } catch (e) {
        return false;
      }
    },

    // Set auth
    setAuth(user) {
      localStorage.setItem(CONFIG.AUTH_KEY, JSON.stringify({
        user: user,
        timestamp: Date.now()
      }));
    },

    // Clear auth
    clearAuth() {
      localStorage.removeItem(CONFIG.AUTH_KEY);
    },

    // Escape HTML
    escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    },

    // Toast notification
    toast(message, type = 'success') {
      let toast = document.querySelector('.cms-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.className = 'cms-toast';
        document.body.appendChild(toast);
      }
      toast.className = `cms-toast ${type} show`;
      toast.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
          ${type === 'success' 
            ? '<path d="M20 6L9 17l-5-5"/>' 
            : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'}
        </svg>
        <span>${utils.escapeHtml(message)}</span>
      `;
      setTimeout(() => toast.classList.remove('show'), 3000);
    }
  };

  // ===== ICONS (SVG) =====
  const ICONS = {
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>'
  };

  // ===== RENDER UI =====
  const ui = {
    // Render floating login button
    renderLoginButton() {
      if (state.isAdmin) return;
      const btn = document.createElement('button');
      btn.className = 'cms-login-btn';
      btn.innerHTML = `${ICONS.lock} <span>Login CMS</span>`;
      btn.onclick = () => modal.showLogin();
      document.body.appendChild(btn);
    },

    // Render admin toolbar
    renderToolbar() {
      const toolbar = document.createElement('div');
      toolbar.className = 'cms-toolbar';
      toolbar.innerHTML = `
        <div class="cms-toolbar-left">
          <span class="cms-toolbar-logo">CMS</span>
          <div class="cms-toolbar-status">
            <span class="cms-toolbar-dot"></span>
            <span>Mode Editor Aktif</span>
          </div>
        </div>
        <div class="cms-toolbar-actions">
          <button class="cms-toolbar-btn" id="cms-btn-export" title="Export Data">
            ${ICONS.download} <span>Export</span>
          </button>
          <button class="cms-toolbar-btn" id="cms-btn-import" title="Import Data">
            ${ICONS.upload} <span>Import</span>
          </button>
          <button class="cms-toolbar-btn danger" id="cms-btn-logout" title="Logout">
            ${ICONS.logout} <span>Logout</span>
          </button>
        </div>
      `;
      document.body.appendChild(toolbar);

      // Event listeners
      document.getElementById('cms-btn-export').onclick = () => cms.exportData();
      document.getElementById('cms-btn-import').onclick = () => cms.importData();
      document.getElementById('cms-btn-logout').onclick = () => cms.logout();
    },

    // Render pencil icons di semua elemen editable
    renderPencils() {
      const editables = document.querySelectorAll('[data-cms-id]');
      editables.forEach(el => {
        // Skip jika sudah ada pencil
        if (el.querySelector('.cms-pencil')) return;

        const pencil = document.createElement('button');
        pencil.className = 'cms-pencil';
        pencil.innerHTML = ICONS.pencil;
        pencil.title = 'Edit konten ini';
        pencil.onclick = (e) => {
          e.stopPropagation();
          e.preventDefault();
          modal.showEditor(el);
        };
        
        // Pastikan parent punya position relative
        const computedStyle = window.getComputedStyle(el);
        if (computedStyle.position === 'static') {
          el.style.position = 'relative';
        }
        
        el.appendChild(pencil);
      });
    },

    // Apply saved content ke DOM
    applySavedContent() {
      const data = state.data[state.currentPage] || {};
      Object.keys(data).forEach(id => {
        const el = document.querySelector(`[data-cms-id="${id}"]`);
        if (!el) return;

        const item = data[id];
        
        // Simpan konten original untuk reset
        if (!state.originalContent[id]) {
          state.originalContent[id] = {
            html: el.innerHTML,
            text: el.textContent
          };
        }

        // Apply berdasarkan tipe
        if (item.type === 'text' || item.type === 'html') {
          // Hapus pencil lama dulu
          const pencil = el.querySelector('.cms-pencil');
          el.innerHTML = item.value;
          if (pencil) el.appendChild(pencil);
        } else if (item.type === 'image') {
          const img = el.tagName === 'IMG' ? el : el.querySelector('img');
          if (img) img.src = item.value;
        } else if (item.type === 'link') {
          const link = el.tagName === 'A' ? el : el.querySelector('a');
          if (link) link.href = item.value;
        }
      });
    }
  };

  // ===== MODAL =====
  const modal = {
    overlay: null,

    init() {
      this.overlay = document.createElement('div');
      this.overlay.className = 'cms-modal-overlay';
      document.body.appendChild(this.overlay);
    },

    showLogin() {
      this.overlay.innerHTML = `
        <div class="cms-modal cms-login-modal">
          <div class="cms-modal-header">
            <div class="cms-modal-title">
              ${ICONS.lock}
              <span>Login CMS</span>
            </div>
            <button class="cms-modal-close" onclick="cms.modal.close()">×</button>
          </div>
          <div class="cms-modal-body">
            <div class="cms-login-logo">
              <div class="cms-login-logo-icon">
                ${ICONS.lock}
              </div>
              <h3>Bank Damara CMS</h3>
              <p>Masuk untuk mengedit konten website</p>
            </div>
            <div class="cms-login-error" id="cms-login-error">Username atau password salah</div>
            <form id="cms-login-form">
              <div class="cms-field">
                <label>Username</label>
                <input type="text" id="cms-login-user" autocomplete="username" required>
              </div>
              <div class="cms-field">
                <label>Password</label>
                <input type="password" id="cms-login-pass" autocomplete="current-password" required>
              </div>
              <button type="submit" class="cms-btn cms-btn-primary" style="width:100%;margin-top:8px;">
                Masuk
              </button>
            </form>
            <p style="text-align:center;font-size:12px;color:#94a3b8;margin-top:16px;">
              Default: admin / damara2026
            </p>
          </div>
        </div>
      `;
      this.overlay.classList.add('active');

      document.getElementById('cms-login-form').onsubmit = (e) => {
        e.preventDefault();
        const user = document.getElementById('cms-login-user').value;
        const pass = document.getElementById('cms-login-pass').value;
        
        if (user === CONFIG.ADMIN_USER && utils.simpleHash(pass) === utils.simpleHash(CONFIG.ADMIN_PASS_HASH)) {
          utils.setAuth(user);
          this.close();
          utils.toast('Login berhasil! Mode editor aktif.', 'success');
          setTimeout(() => location.reload(), 800);
        } else {
          document.getElementById('cms-login-error').classList.add('show');
        }
      };
    },

    showEditor(el) {
      const id = el.getAttribute('data-cms-id');
      const type = el.getAttribute('data-cms-type') || 'text';
      const label = el.getAttribute('data-cms-label') || 'Konten';
      
      // Ambil value saat ini
      let currentValue = '';
      if (type === 'image') {
        const img = el.tagName === 'IMG' ? el : el.querySelector('img');
        currentValue = img ? img.src : '';
      } else if (type === 'link') {
        const link = el.tagName === 'A' ? el : el.querySelector('a');
        currentValue = link ? link.href : '';
      } else {
        // Untuk text/html, ambil inner content tanpa pencil
        const clone = el.cloneNode(true);
        const pencil = clone.querySelector('.cms-pencil');
        if (pencil) pencil.remove();
        currentValue = type === 'html' ? clone.innerHTML : clone.textContent;
      }

      // Cek apakah ada data tersimpan
      const savedData = state.data[state.currentPage]?.[id];
      if (savedData) currentValue = savedData.value;

      let fieldHtml = '';
      if (type === 'text') {
        fieldHtml = `
          <div class="cms-field">
            <label>${utils.escapeHtml(label)}</label>
            <input type="text" id="cms-editor-value" value="${utils.escapeHtml(currentValue)}">
            <div class="cms-field-hint">Teks sederhana (tanpa format HTML)</div>
          </div>
        `;
      } else if (type === 'html') {
        fieldHtml = `
          <div class="cms-field">
            <label>${utils.escapeHtml(label)}</label>
            <div class="cms-field-tabs">
              <button class="cms-field-tab active" data-tab="visual">Visual</button>
              <button class="cms-field-tab" data-tab="code">HTML Code</button>
            </div>
            <div id="cms-tab-visual">
              <textarea id="cms-editor-value">${utils.escapeHtml(currentValue)}</textarea>
              <div class="cms-field-hint">Gunakan tab "HTML Code" untuk edit manual</div>
            </div>
            <div id="cms-tab-code" style="display:none;">
              <textarea id="cms-editor-value-code" style="font-family:monospace;font-size:13px;">${utils.escapeHtml(currentValue)}</textarea>
            </div>
          </div>
        `;
      } else if (type === 'image') {
        fieldHtml = `
          <div class="cms-field">
            <label>URL Gambar</label>
            <input type="url" id="cms-editor-value" value="${utils.escapeHtml(currentValue)}" placeholder="https://...">
            <div class="cms-field-hint">Masukkan URL gambar (disarankan: Unsplash, Cloudinary, atau upload ke hosting)</div>
          </div>
          <div class="cms-field">
            <label>Preview</label>
            <img id="cms-editor-preview" src="${utils.escapeHtml(currentValue)}" style="max-width:100%;max-height:200px;border-radius:8px;border:1px solid #e2e8f0;">
          </div>
        `;
      } else if (type === 'link') {
        fieldHtml = `
          <div class="cms-field">
            <label>URL Link</label>
            <input type="url" id="cms-editor-value" value="${utils.escapeHtml(currentValue)}" placeholder="https://... atau #section">
          </div>
        `;
      }

      this.overlay.innerHTML = `
        <div class="cms-modal">
          <div class="cms-modal-header">
            <div class="cms-modal-title">
              ${ICONS.pencil}
              <span>Edit: ${utils.escapeHtml(label)}</span>
            </div>
            <button class="cms-modal-close" onclick="cms.modal.close()">×</button>
          </div>
          <div class="cms-modal-body">
            <div class="cms-field">
              <label style="color:#94a3b8;font-size:11px;font-family:monospace;">ID: ${id}</label>
            </div>
            ${fieldHtml}
          </div>
          <div class="cms-modal-footer">
            <button class="cms-btn cms-btn-secondary" onclick="cms.modal.close()">Batal</button>
            <button class="cms-btn cms-btn-primary" id="cms-editor-save">
              ${ICONS.save} Simpan Perubahan
            </button>
          </div>
        </div>
      `;
      this.overlay.classList.add('active');

      // Tab switcher untuk HTML
      if (type === 'html') {
        const tabs = this.overlay.querySelectorAll('.cms-field-tab');
        tabs.forEach(tab => {
          tab.onclick = () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const tabName = tab.dataset.tab;
            document.getElementById('cms-tab-visual').style.display = tabName === 'visual' ? 'block' : 'none';
            document.getElementById('cms-tab-code').style.display = tabName === 'code' ? 'block' : 'none';
            
            // Sync content
            if (tabName === 'code') {
              document.getElementById('cms-editor-value-code').value = document.getElementById('cms-editor-value').value;
            } else {
              document.getElementById('cms-editor-value').value = document.getElementById('cms-editor-value-code').value;
            }
          };
        });
      }

      // Image preview
      if (type === 'image') {
        const input = document.getElementById('cms-editor-value');
        const preview = document.getElementById('cms-editor-preview');
        input.oninput = () => { preview.src = input.value; };
      }

      // Save button
      document.getElementById('cms-editor-save').onclick = () => {
        let value = '';
        if (type === 'html') {
          const activeTab = this.overlay.querySelector('.cms-field-tab.active').dataset.tab;
          value = activeTab === 'code' 
            ? document.getElementById('cms-editor-value-code').value
            : document.getElementById('cms-editor-value').value;
        } else {
          value = document.getElementById('cms-editor-value').value;
        }

        cms.saveContent(id, type, value, label);
        this.close();
      };
    },

    close() {
      if (this.overlay) this.overlay.classList.remove('active');
    }
  };

  // ===== CMS CORE =====
  const cms = {
    modal: modal,

    init() {
      // Load data
      state.data = utils.loadData();
      state.isAdmin = utils.checkAuth();

      // Init modal
      modal.init();

      if (state.isAdmin) {
        // Mode admin
        document.body.classList.add('cms-admin-mode');
        ui.renderToolbar();
        // Delay render pencils agar DOM siap
        setTimeout(() => ui.renderPencils(), 100);
      } else {
        // Mode publik - apply saved content
        ui.applySavedContent();
        ui.renderLoginButton();
      }

      console.log(`%c🏦 CMS Damara v${CONFIG.VERSION} loaded | Page: ${state.currentPage} | Admin: ${state.isAdmin}`, 
        'color: #3b82f6; font-weight: bold;');
    },

    saveContent(id, type, value, label) {
      if (!state.data[state.currentPage]) state.data[state.currentPage] = {};
      state.data[state.currentPage][id] = {
        type: type,
        value: value,
        label: label,
        updatedAt: new Date().toISOString()
      };

      if (utils.saveData(state.data)) {
        // Apply ke DOM
        const el = document.querySelector(`[data-cms-id="${id}"]`);
        if (el) {
          const pencil = el.querySelector('.cms-pencil');
          if (type === 'text' || type === 'html') {
            el.innerHTML = value;
          } else if (type === 'image') {
            const img = el.tagName === 'IMG' ? el : el.querySelector('img');
            if (img) img.src = value;
          } else if (type === 'link') {
            const link = el.tagName === 'A' ? el : el.querySelector('a');
            if (link) link.href = value;
          }
          if (pencil) el.appendChild(pencil);
        }
        utils.toast('Konten berhasil disimpan!', 'success');
      } else {
        utils.toast('Gagal menyimpan. Storage penuh?', 'error');
      }
    },

    logout() {
      if (confirm('Yakin ingin logout dari mode editor?')) {
        utils.clearAuth();
        utils.toast('Logout berhasil', 'success');
        setTimeout(() => location.reload(), 800);
      }
    },

    exportData() {
      const data = utils.loadData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cms-damara-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      utils.toast('Data berhasil di-export!', 'success');
    },

    importData() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json';
      input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const data = JSON.parse(ev.target.result);
            if (confirm('Import akan MENGGANTI semua data saat ini. Lanjutkan?')) {
              utils.saveData(data);
              utils.toast('Data berhasil di-import! Reload halaman.', 'success');
              setTimeout(() => location.reload(), 1000);
            }
          } catch (err) {
            utils.toast('File tidak valid!', 'error');
          }
        };
        reader.readAsText(file);
      };
      input.click();
    },

    resetPage() {
      if (confirm(`Reset semua konten di halaman "${state.currentPage}" ke default?`)) {
        delete state.data[state.currentPage];
        utils.saveData(state.data);
        utils.toast('Halaman direset ke default', 'success');
        setTimeout(() => location.reload(), 800);
      }
    }
  };

  // Expose ke global
  window.CMS = cms;

  // Auto-init saat DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => cms.init());
  } else {
    cms.init();
  }
})();