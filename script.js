'use strict';

// ═══════════════════════════════════════════════════════════════
//  STORAGE
// ═══════════════════════════════════════════════════════════════
const STORE_KEY = 'balancePeople_v2';

function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
  catch { return []; }
}

function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(people));
}

let people = load();

// ═══════════════════════════════════════════════════════════════
//  DOM REFS
// ═══════════════════════════════════════════════════════════════
const totalEl        = document.getElementById('total-amount');
const listEl         = document.getElementById('people-list');
const emptyEl        = document.getElementById('empty-state');
const countBadge     = document.getElementById('count-badge');
const searchInput    = document.getElementById('search-input');
const toastEl        = document.getElementById('toast');

// Modals
const addModal       = document.getElementById('add-modal');
const addOverlay     = document.getElementById('add-overlay');
const detailModal    = document.getElementById('detail-modal');
const detailOverlay  = document.getElementById('detail-overlay');
const confirmModal   = document.getElementById('confirm-modal');
const confirmClear   = document.getElementById('confirm-modal-clear');

// State
let activePersonId   = null;
let toastTimer       = null;
let addQuickSelected = null;
let detailQuickSelected = null;
let partQuickSelected   = null;

// ═══════════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════════
function genId()  { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function fmt(n)   { return '₦' + Number(n).toLocaleString(); }
function esc(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function normName(n) { return n.trim().toLowerCase(); }

function showToast(msg, type = 'success') {
  toastEl.textContent = msg;
  toastEl.className = 'toast show ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.className = 'toast', 2800);
}

// ═══════════════════════════════════════════════════════════════
//  RENDER — full list rebuild
// ═══════════════════════════════════════════════════════════════
function render(filter) {
  if (filter === undefined) filter = searchInput.value;

  // Total
  const total = people.reduce((s, p) => s + p.balance, 0);
  const prev = totalEl.dataset.prev || '0';
  totalEl.textContent = fmt(total);
  totalEl.dataset.prev = total;
  if (String(total) !== prev) {
    totalEl.classList.add('bump');
    setTimeout(() => totalEl.classList.remove('bump'), 300);
  }

  const q = filter.trim().toLowerCase();
  const visible = q ? people.filter(p => p.name.toLowerCase().includes(q)) : people;
  const sorted  = [...visible].sort((a, b) => b.balance - a.balance);

  listEl.innerHTML = '';
  emptyEl.style.display = visible.length === 0 ? 'flex' : 'none';
  countBadge.textContent = visible.length;

  sorted.forEach(p => {
    const isHigh = p.balance >= 100;
    const li = document.createElement('li');
    li.className = 'person-item' + (isHigh ? ' high-balance' : '');
    li.dataset.id = p.id;
    li.innerHTML = `
      <div class="person-info">
        <span class="person-avatar">${esc(p.name[0].toUpperCase())}</span>
        <div class="person-details">
          <span class="person-name">${esc(p.name)}</span>
          ${isHigh ? '<span class="badge">Big Balance 🔥</span>' : ''}
        </div>
      </div>
      <span class="person-balance${isHigh ? ' high' : ''}">${fmt(p.balance)}</span>
    `;
    li.addEventListener('click', () => openDetail(p.id));
    listEl.appendChild(li);
  });
}

// Live update a single person card without full re-render
function updatePersonCard(id) {
  const p  = people.find(x => x.id === id);
  const li = listEl.querySelector(`[data-id="${id}"]`);
  if (!p || !li) { render(); return; }

  const isHigh = p.balance >= 100;
  li.className = 'person-item' + (isHigh ? ' high-balance' : '');
  li.querySelector('.person-balance').textContent = fmt(p.balance);
  li.querySelector('.person-balance').className   = 'person-balance' + (isHigh ? ' high' : '');

  const badge = li.querySelector('.badge');
  if (isHigh && !badge) {
    const d = li.querySelector('.person-details');
    const b = document.createElement('span');
    b.className = 'badge'; b.textContent = 'Big Balance 🔥';
    d.appendChild(b);
  } else if (!isHigh && badge) badge.remove();

  // Update total
  const total = people.reduce((s, p) => s + p.balance, 0);
  totalEl.textContent = fmt(total);
  totalEl.classList.add('bump');
  setTimeout(() => totalEl.classList.remove('bump'), 300);
}

// ═══════════════════════════════════════════════════════════════
//  QUICK-BTN HELPERS
// ═══════════════════════════════════════════════════════════════
function bindQuickBtns(rowId, activeClass, onSelect) {
  document.getElementById(rowId).querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(rowId).querySelectorAll('.quick-btn')
        .forEach(b => b.classList.remove('active', 'active-blue'));
      btn.classList.add(activeClass || 'active');
      onSelect(parseInt(btn.dataset.val, 10));
    });
  });
}

function resetQuickRow(rowId) {
  document.getElementById(rowId).querySelectorAll('.quick-btn')
    .forEach(b => b.classList.remove('active', 'active-blue'));
}

// ═══════════════════════════════════════════════════════════════
//  MODAL HELPERS
// ═══════════════════════════════════════════════════════════════
function openModal(modal, overlay)  { modal.classList.add('open'); overlay.classList.add('open'); }
function closeModal(modal, overlay) { modal.classList.remove('open'); overlay.classList.remove('open'); }

// ═══════════════════════════════════════════════════════════════
//  ADD BALANCE MODAL
// ═══════════════════════════════════════════════════════════════
document.getElementById('btn-add').addEventListener('click', () => {
  // Reset form
  document.getElementById('add-name').value = '';
  document.getElementById('add-custom').value = '';
  addQuickSelected = null;
  resetQuickRow('add-quick-row');
  openModal(addModal, addOverlay);
  setTimeout(() => document.getElementById('add-name').focus(), 150);
});

document.getElementById('add-close').addEventListener('click',  () => closeModal(addModal, addOverlay));
addOverlay.addEventListener('click',                            () => closeModal(addModal, addOverlay));

bindQuickBtns('add-quick-row', 'active', val => {
  addQuickSelected = val;
  document.getElementById('add-custom').value = '';
});

document.getElementById('add-custom').addEventListener('input', function() {
  if (this.value) { addQuickSelected = null; resetQuickRow('add-quick-row'); }
});

document.getElementById('btn-confirm-add').addEventListener('click', () => {
  const nameRaw = document.getElementById('add-name').value.trim();
  const custom  = parseInt(document.getElementById('add-custom').value, 10);
  const amount  = addQuickSelected || (isNaN(custom) ? 0 : custom);

  if (!nameRaw)          { showToast('Put the person name! 👆', 'error'); return; }
  if (!amount || amount < 1) { showToast('Choose or type an amount! 💰', 'error'); return; }

  const key      = normName(nameRaw);
  const existing = people.find(p => normName(p.name) === key);

  if (existing) {
    existing.balance += amount;
    save();
    updatePersonCard(existing.id);
    showToast(`${existing.name} balance don increase by ${fmt(amount)} 👍`);
  } else {
    const newPerson = { id: genId(), name: nameRaw, balance: amount, addedAt: Date.now() };
    people.push(newPerson);
    save();
    render();
    showToast(`${nameRaw} added! Balance: ${fmt(amount)} ✅`);
  }

  // Close modal immediately — no refresh needed
  closeModal(addModal, addOverlay);
});

// ═══════════════════════════════════════════════════════════════
//  DETAIL MODAL
// ═══════════════════════════════════════════════════════════════
function openDetail(id) {
  activePersonId = id;
  const p = people.find(x => x.id === id);
  if (!p) return;

  document.getElementById('detail-avatar').textContent  = p.name[0].toUpperCase();
  document.getElementById('detail-name').textContent    = p.name;
  document.getElementById('detail-balance').textContent = fmt(p.balance);

  // Reset tabs
  switchTab('add-more');

  // Reset inputs
  document.getElementById('detail-custom').value = '';
  document.getElementById('part-custom').value   = '';
  detailQuickSelected = null;
  partQuickSelected   = null;
  resetQuickRow('detail-quick-row');
  resetQuickRow('part-quick-row');
  updatePartPayPreview(p);

  openModal(detailModal, detailOverlay);
}

document.getElementById('detail-close').addEventListener('click', () => closeModal(detailModal, detailOverlay));
detailOverlay.addEventListener('click',                           () => closeModal(detailModal, detailOverlay));

// ─── Tabs ───────────────────────────────────────────────────────
function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabName));
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ─── Add More ───────────────────────────────────────────────────
bindQuickBtns('detail-quick-row', 'active', val => {
  detailQuickSelected = val;
  document.getElementById('detail-custom').value = '';
});

document.getElementById('detail-custom').addEventListener('input', function() {
  if (this.value) { detailQuickSelected = null; resetQuickRow('detail-quick-row'); }
});

document.getElementById('btn-add-more').addEventListener('click', () => {
  const p = people.find(x => x.id === activePersonId);
  if (!p) return;

  const custom = parseInt(document.getElementById('detail-custom').value, 10);
  const amount = detailQuickSelected || (isNaN(custom) ? 0 : custom);

  if (!amount || amount < 1) { showToast('Choose or type an amount!', 'error'); return; }

  p.balance += amount;
  save();

  // Live update — no page refresh
  document.getElementById('detail-balance').textContent = fmt(p.balance);
  updatePersonCard(activePersonId);
  updatePartPayPreview(p);
  showToast(`+${fmt(amount)} added to ${p.name} 👍`);

  // Reset selection
  detailQuickSelected = null;
  resetQuickRow('detail-quick-row');
  document.getElementById('detail-custom').value = '';
});

// ─── Part Payment ───────────────────────────────────────────────
bindQuickBtns('part-quick-row', 'active-blue', val => {
  partQuickSelected = val;
  document.getElementById('part-custom').value = '';
  updatePartPayPreview(people.find(x => x.id === activePersonId));
});

document.getElementById('part-custom').addEventListener('input', function() {
  if (this.value) { partQuickSelected = null; resetQuickRow('part-quick-row'); }
  updatePartPayPreview(people.find(x => x.id === activePersonId));
});

function updatePartPayPreview(p) {
  if (!p) return;
  const custom  = parseInt(document.getElementById('part-custom').value, 10);
  const payment = partQuickSelected || (isNaN(custom) ? 0 : custom);
  const left    = p.balance - payment;
  const el      = document.getElementById('pp-remaining');

  if (!payment) {
    el.textContent = fmt(p.balance);
    el.className   = 'pp-remaining';
  } else if (left > 0) {
    el.textContent = fmt(left) + ' left';
    el.className   = 'pp-remaining';
  } else if (left === 0) {
    el.textContent = '₦0 — Fully Paid! ✅';
    el.className   = 'pp-remaining zero';
  } else {
    el.textContent = fmt(Math.abs(left)) + ' overpaid!';
    el.className   = 'pp-remaining over';
  }
}

document.getElementById('btn-part-pay').addEventListener('click', () => {
  const p = people.find(x => x.id === activePersonId);
  if (!p) return;

  const custom  = parseInt(document.getElementById('part-custom').value, 10);
  const payment = partQuickSelected || (isNaN(custom) ? 0 : custom);

  if (!payment || payment < 1) { showToast('Enter the payment amount! 💵', 'error'); return; }
  if (payment > p.balance)     { showToast(`Payment sef pass balance! Max is ${fmt(p.balance)}`, 'error'); return; }

  p.balance -= payment;
  save();

  // Live update in modal
  document.getElementById('detail-balance').textContent = fmt(p.balance);
  updatePersonCard(activePersonId);

  if (p.balance === 0) {
    // Fully paid via part payment — prompt removal
    showToast(`${p.name} don clear balance! 🎉`, 'success');
    closeModal(detailModal, detailOverlay);
    document.getElementById('confirm-name').textContent   = p.name;
    document.getElementById('confirm-amount').textContent = 'full';
    confirmModal.classList.add('open');
  } else {
    showToast(`${fmt(payment)} recorded. ${p.name} still owes ${fmt(p.balance)} 💵`, 'info');
    // Reset part pay inputs
    partQuickSelected = null;
    resetQuickRow('part-quick-row');
    document.getElementById('part-custom').value = '';
    updatePartPayPreview(p);
  }
});

// ─── Don Pay ────────────────────────────────────────────────────
document.getElementById('btn-don-pay').addEventListener('click', () => {
  const p = people.find(x => x.id === activePersonId);
  if (!p) return;

  document.getElementById('confirm-name').textContent   = p.name;
  document.getElementById('confirm-amount').textContent = fmt(p.balance);
  closeModal(detailModal, detailOverlay);
  confirmModal.classList.add('open');
});

// ═══════════════════════════════════════════════════════════════
//  CONFIRM DON PAY
// ═══════════════════════════════════════════════════════════════
document.getElementById('confirm-cancel').addEventListener('click', () => {
  confirmModal.classList.remove('open');
  if (activePersonId) openModal(detailModal, detailOverlay);
});

document.getElementById('confirm-yes').addEventListener('click', () => {
  const p = people.find(x => x.id === activePersonId);
  if (p) {
    const name = p.name;
    people = people.filter(x => x.id !== activePersonId);
    save();
    render();
    showToast(`${name} don pay! Account closed ✅`);
  }
  confirmModal.classList.remove('open');
  activePersonId = null;
});

// ═══════════════════════════════════════════════════════════════
//  CLEAR ALL
// ═══════════════════════════════════════════════════════════════
document.getElementById('btn-clear-all').addEventListener('click', () => {
  if (people.length === 0) { showToast('No records to clear.', 'error'); return; }
  confirmClear.classList.add('open');
});

document.getElementById('clear-cancel').addEventListener('click', () => {
  confirmClear.classList.remove('open');
});

document.getElementById('clear-yes').addEventListener('click', () => {
  people = [];
  save();
  render();
  confirmClear.classList.remove('open');
  showToast('All records cleared! Fresh start 🔄', 'info');
});

// ═══════════════════════════════════════════════════════════════
//  SEARCH
// ═══════════════════════════════════════════════════════════════
searchInput.addEventListener('input', () => render(searchInput.value));

// ═══════════════════════════════════════════════════════════════
//  REFRESH BUTTON
// ═══════════════════════════════════════════════════════════════
document.getElementById('btn-refresh').addEventListener('click', () => {
  people = load();
  render();
  showToast('List refreshed! ✅', 'info');
});

// ═══════════════════════════════════════════════════════════════
//  PWA INSTALL BUTTON — FIXED
//  Strategy: show install button always as a manual prompt.
//  On browsers that support beforeinstallprompt, use it.
//  On iOS (no beforeinstallprompt), show instructions.
// ═══════════════════════════════════════════════════════════════
const installBtn = document.getElementById('btn-install');
let deferredPrompt = null;

// Show the button right away — let users know they can install
installBtn.classList.remove('hidden');

// Check if already installed (standalone mode)
const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true;

if (isStandalone) {
  // Running as installed app — hide install button
  installBtn.classList.add('hidden');
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove('hidden');
});

installBtn.addEventListener('click', async () => {
  if (deferredPrompt) {
    // Chrome / Android — native install
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('App installed! 🎉 Open from your home screen', 'success');
      installBtn.classList.add('hidden');
    }
    deferredPrompt = null;
  } else {
    // iOS Safari or already installed browser — show manual instructions
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      showToast('Tap Share → "Add to Home Screen" to install 📲', 'info');
    } else {
      showToast('Click ⋮ menu → "Install app" or "Add to Home Screen" 📲', 'info');
    }
  }
});

window.addEventListener('appinstalled', () => {
  installBtn.classList.add('hidden');
  deferredPrompt = null;
  showToast('App installed successfully! 🎉', 'success');
});

// ═══════════════════════════════════════════════════════════════
//  SERVICE WORKER
// ═══════════════════════════════════════════════════════════════
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js')
      .then(() => console.log('SW registered'))
      .catch(err => console.warn('SW failed:', err));
  });
}

// ═══════════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════════
render();
