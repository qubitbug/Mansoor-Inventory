// ==========================================
// Mansoor Shoes - Inventory, Orders & Khata
// ==========================================

// State
let orders = [];
let notes = [];
let settings = {
  storeName: 'Mansoor Shoes',
  currency: 'Rs.'
};
let activeTab = 'tab-dashboard';
let activeOrderFilter = 'all';
let dashPeriod = 'today';
let deferredInstallPrompt = null;

// --- Local Storage Keys ---
const STORAGE_KEYS = {
  ORDERS: 'mansoor_shoes_orders_v2',
  NOTES: 'mansoor_shoes_notes_v2',
  SETTINGS: 'mansoor_shoes_settings_v2'
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  setupEventListeners();
  renderApp();
  registerServiceWorker();
});

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.log('SW registration skipped:', err);
      });
    });
  }
}

// --- Data Persistence ---
function loadData() {
  try {
    const savedOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
    const savedNotes = localStorage.getItem(STORAGE_KEYS.NOTES);
    const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);

    if (savedOrders) orders = JSON.parse(savedOrders);
    if (savedNotes) notes = JSON.parse(savedNotes);
    if (savedSettings) settings = { ...settings, ...JSON.parse(savedSettings) };
  } catch (e) {
    console.error('Error loading data:', e);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving data:', e);
  }
}

// --- Render Functions ---
function renderApp() {
  updateSettingsUI();
  renderDashboard();
  renderOrders();
  renderNotes();
}

function updateSettingsUI() {
  document.getElementById('headerStoreName').textContent = settings.storeName || 'Mansoor Shoes';
  document.getElementById('settingStoreName').value = settings.storeName || 'Mansoor Shoes';
  document.getElementById('settingCurrency').value = settings.currency || 'Rs.';

  document.querySelectorAll('.currencyLabel').forEach(el => {
    el.textContent = settings.currency || 'Rs.';
  });
}

// --- TAB SWITCHING ---
function switchTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById(tabId);
  if (target) target.classList.remove('hidden');

  // Update Nav Bar Icons styling
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isTarget = btn.getAttribute('data-tab') === tabId;
    btn.classList.toggle('text-indigo-600', isTarget);
    btn.classList.toggle('text-slate-400', !isTarget);
    btn.querySelector('span').classList.toggle('font-bold', isTarget);
    btn.querySelector('span').classList.toggle('font-semibold', !isTarget);
  });

  if (tabId === 'tab-dashboard') renderDashboard();
  if (tabId === 'tab-orders') renderOrders();
  if (tabId === 'tab-notes') renderNotes();
}

// --- DASHBOARD CALCULATIONS ---
function renderDashboard() {
  const curr = settings.currency || 'Rs.';
  const todayStr = new Date().toISOString().split('T')[0];
  const now = new Date();

  // Period filter logic
  let filteredOrders = orders.filter(o => {
    if (dashPeriod === 'all') return true;
    if (dashPeriod === 'today') return o.date === todayStr;
    const orderDate = new Date(o.date);
    if (dashPeriod === 'week') {
      const diffTime = Math.abs(now - orderDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 7;
    }
    if (dashPeriod === 'month') {
      return orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear();
    }
    return true;
  });

  // Calculate stats
  // Total Sales billed in period
  const totalSalesAmount = filteredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  // Total Payments collected in period (from order payments log)
  let totalCollected = 0;
  let collectedTransactions = 0;
  orders.forEach(o => {
    (o.payments || []).forEach(p => {
      let includePayment = false;
      if (dashPeriod === 'all') includePayment = true;
      else if (dashPeriod === 'today') includePayment = (p.date === todayStr);
      else if (dashPeriod === 'week') {
        const pDate = new Date(p.date);
        const diffDays = Math.ceil(Math.abs(now - pDate) / (1000 * 60 * 60 * 24));
        includePayment = (diffDays <= 7);
      } else if (dashPeriod === 'month') {
        const pDate = new Date(p.date);
        includePayment = (pDate.getMonth() === now.getMonth() && pDate.getFullYear() === now.getFullYear());
      }

      if (includePayment) {
        totalCollected += (Number(p.amount) || 0);
        collectedTransactions++;
      }
    });
  });

  // Outstanding Market Dues (Always overall active dues)
  let totalOutstandingDues = 0;
  let customersWithDue = 0;
  orders.forEach(o => {
    const due = Number(o.due) || 0;
    if (due > 0) {
      totalOutstandingDues += due;
      customersWithDue++;
    }
  });

  // Update UI Elements
  document.getElementById('statCollected').textContent = `${curr} ${totalCollected.toLocaleString()}`;
  document.getElementById('statCollectedCount').textContent = `${collectedTransactions} payments received`;

  document.getElementById('statSales').textContent = `${curr} ${totalSalesAmount.toLocaleString()}`;
  document.getElementById('statSalesCount').textContent = `${filteredOrders.length} orders placed`;

  document.getElementById('statTotalDues').textContent = `${curr} ${totalOutstandingDues.toLocaleString()}`;
  document.getElementById('statDuesCustomerCount').textContent = `${customersWithDue} customer(s) with pending balance`;

  // Badge on navigation
  const navBadge = document.getElementById('navDueBadge');
  if (customersWithDue > 0) {
    navBadge.textContent = customersWithDue;
    navBadge.classList.remove('hidden');
  } else {
    navBadge.classList.add('hidden');
  }

  // Render recent activity (last 5 orders)
  const recentList = document.getElementById('recentActivityList');
  recentList.innerHTML = '';

  const recentOrders = [...orders].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (recentOrders.length === 0) {
    recentList.innerHTML = `<p class="text-xs text-slate-400 py-4 text-center">No orders recorded yet. Tap "+ New Order" to start!</p>`;
    return;
  }

  recentOrders.forEach(o => {
    const isDue = (Number(o.due) || 0) > 0;
    const itemEl = document.createElement('div');
    itemEl.className = 'py-2.5 flex items-center justify-between';
    itemEl.innerHTML = `
      <div class="flex items-center space-x-3">
        <div class="w-8 h-8 rounded-full ${isDue ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'} flex items-center justify-center font-bold text-xs">
          ${o.custName.charAt(0).toUpperCase()}
        </div>
        <div>
          <p class="text-xs font-bold text-slate-800">${escapeHtml(o.custName)}</p>
          <p class="text-[11px] text-slate-500">${escapeHtml(o.items)}</p>
        </div>
      </div>
      <div class="text-right">
        <p class="text-xs font-extrabold text-slate-900">${curr} ${(Number(o.total) || 0).toLocaleString()}</p>
        <span class="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded-full ${isDue ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
          ${isDue ? `Due: ${curr} ${Number(o.due).toLocaleString()}` : 'Paid'}
        </span>
      </div>
    `;
    recentList.appendChild(itemEl);
  });
}

// --- ORDERS & KHATA LIST ---
function renderOrders() {
  const curr = settings.currency || 'Rs.';
  const listEl = document.getElementById('ordersList');
  const searchVal = (document.getElementById('orderSearchInput').value || '').toLowerCase().trim();

  // Counts
  let countAll = orders.length;
  let countDue = orders.filter(o => (Number(o.due) || 0) > 0).length;
  let countPaid = orders.filter(o => (Number(o.due) || 0) <= 0).length;

  document.getElementById('countAll').textContent = countAll;
  document.getElementById('countDue').textContent = countDue;
  document.getElementById('countPaid').textContent = countPaid;

  // Filter
  let filtered = orders.filter(o => {
    const isDue = (Number(o.due) || 0) > 0;
    if (activeOrderFilter === 'due' && !isDue) return false;
    if (activeOrderFilter === 'paid' && isDue) return false;

    if (searchVal) {
      const matchName = (o.custName || '').toLowerCase().includes(searchVal);
      const matchPhone = (o.custPhone || '').toLowerCase().includes(searchVal);
      const matchItem = (o.items || '').toLowerCase().includes(searchVal);
      return matchName || matchPhone || matchItem;
    }
    return true;
  });

  // Sort: pending dues first, then by date descending
  filtered.sort((a, b) => {
    const dueA = Number(a.due) || 0;
    const dueB = Number(b.due) || 0;
    if (dueA > 0 && dueB <= 0) return -1;
    if (dueB > 0 && dueA <= 0) return 1;
    return new Date(b.date) - new Date(a.date);
  });

  listEl.innerHTML = '';
  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100 text-slate-400">
        <svg class="w-12 h-12 mx-auto mb-2 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
        </svg>
        <p class="text-sm font-semibold text-slate-600">No orders match this filter</p>
        <p class="text-xs text-slate-400 mt-1">Tap "+ New Order" to record an order or sale.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(o => {
    const isDue = (Number(o.due) || 0) > 0;
    const card = document.createElement('div');
    card.className = `bg-white rounded-2xl p-4 shadow-sm border transition ${isDue ? 'border-rose-200 bg-rose-50/20' : 'border-slate-100'}`;

    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h4 class="font-bold text-slate-800 text-sm">${escapeHtml(o.custName)}</h4>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isDue ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-emerald-100 text-emerald-700'}">
              ${isDue ? 'Udhaar / Due' : 'Paid in Full'}
            </span>
          </div>
          ${o.custPhone ? `<p class="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><svg class="w-3 h-3 text-emerald-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"/></svg>${escapeHtml(o.custPhone)}</p>` : ''}
          <p class="text-xs text-indigo-700 font-medium mt-1.5 flex items-center gap-1">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
            ${escapeHtml(o.items)}
          </p>
        </div>
        <div class="text-right">
          <p class="text-[10px] text-slate-400 font-medium">${escapeHtml(o.date)}</p>
          <div class="text-xs text-slate-500 mt-1">Total: <span class="font-bold text-slate-800">${curr} ${Number(o.total).toLocaleString()}</span></div>
          <div class="text-xs ${isDue ? 'text-rose-600 font-bold' : 'text-emerald-600 font-semibold'} mt-0.5">
            ${isDue ? `Pending: ${curr} ${Number(o.due).toLocaleString()}` : `Paid: ${curr} ${Number(o.paid).toLocaleString()}`}
          </div>
        </div>
      </div>

      ${o.notes ? `<p class="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg mt-2.5 border border-slate-100 italic">“${escapeHtml(o.notes)}”</p>` : ''}

      <!-- Action Buttons -->
      <div class="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 gap-2">
        <div class="flex items-center gap-1.5">
          ${isDue ? `
            <button onclick="openCollectModal('${o.id}')" class="px-3 py-1.5 bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-emerald-700 active:scale-95 transition flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg> Collect Due
            </button>
          ` : `
            <span class="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Settled
            </span>
          `}
          ${o.custPhone ? `
            <button onclick="shareWhatsApp('${o.id}')" title="WhatsApp Receipt" class="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 font-semibold text-xs rounded-xl hover:bg-emerald-100 active:scale-95 transition flex items-center gap-1">
              WhatsApp
            </button>
          ` : ''}
        </div>

        <button onclick="deleteOrder('${o.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition" title="Delete">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>
      </div>
    `;

    listEl.appendChild(card);
  });
}

// --- DAILY NOTES ---
function renderNotes() {
  const listEl = document.getElementById('notesList');
  listEl.innerHTML = '';

  if (notes.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100 text-slate-400">
        <svg class="w-12 h-12 mx-auto mb-2 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
        </svg>
        <p class="text-sm font-semibold text-slate-600">No daily notes saved</p>
        <p class="text-xs text-slate-400 mt-1">Tap "+ Add Note" to keep track of reminders and shop expenses.</p>
      </div>
    `;
    return;
  }

  // Sort notes by date descending
  const sortedNotes = [...notes].sort((a, b) => (b.id > a.id ? 1 : -1));

  sortedNotes.forEach(nt => {
    let catBadge = 'bg-slate-100 text-slate-700';
    if (nt.category === 'Supplier') catBadge = 'bg-indigo-100 text-indigo-700';
    if (nt.category === 'Expense') catBadge = 'bg-amber-100 text-amber-800';
    if (nt.category === 'Urgent') catBadge = 'bg-rose-100 text-rose-700';

    const card = document.createElement('div');
    card.className = 'bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2';
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${catBadge}">
          ${escapeHtml(nt.category || 'General')}
        </span>
        <div class="flex items-center gap-2">
          <span class="text-[10px] text-slate-400 font-medium">${escapeHtml(nt.date || '')}</span>
          <button onclick="deleteNote('${nt.id}')" class="text-slate-300 hover:text-rose-500 transition">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <p class="text-xs text-slate-700 whitespace-pre-line font-medium leading-relaxed">${escapeHtml(nt.text)}</p>
    `;
    listEl.appendChild(card);
  });
}

// --- EVENT LISTENERS ---
function setupEventListeners() {
  // Navigation
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
  });

  document.getElementById('navAddBtn').addEventListener('click', () => openNewOrderModal());
  document.getElementById('openNewOrderBtn').addEventListener('click', () => openNewOrderModal());
  document.getElementById('openNewNoteBtn').addEventListener('click', () => openNewNoteModal());
  document.getElementById('addNoteInlineBtn').addEventListener('click', () => openNewNoteModal());
  document.getElementById('viewAllOrdersBtn').addEventListener('click', () => switchTab('tab-orders'));
  document.getElementById('viewDuesShortcut').addEventListener('click', () => {
    switchTab('tab-orders');
    setOrderFilter('due');
  });

  // Dashboard Period Filters
  document.querySelectorAll('.dash-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.dash-filter-btn').forEach(b => {
        b.classList.remove('bg-white', 'text-indigo-700', 'shadow-sm');
        b.classList.add('text-slate-600');
      });
      btn.classList.add('bg-white', 'text-indigo-700', 'shadow-sm');
      btn.classList.remove('text-slate-600');
      dashPeriod = btn.getAttribute('data-period');
      renderDashboard();
    });
  });

  // Orders Filter Pills
  document.querySelectorAll('.order-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      setOrderFilter(btn.getAttribute('data-filter'));
    });
  });

  document.getElementById('orderSearchInput').addEventListener('input', () => renderOrders());

  // Modal Closers
  document.getElementById('closeOrderModalBtn').addEventListener('click', () => closeNewOrderModal());
  document.getElementById('closeCollectModalBtn').addEventListener('click', () => closeCollectModal());
  document.getElementById('closeNoteModalBtn').addEventListener('click', () => closeNewNoteModal());

  // Install App PWA handlers
  setupInstallPrompt();

  // Order Form dynamic calculation
  const totalInput = document.getElementById('orderTotalAmount');
  const paidInput = document.getElementById('orderPaidAmount');
  const dueDisplay = document.getElementById('orderDueDisplay');

  function updateDueCalc() {
    const total = parseFloat(totalInput.value) || 0;
    const paid = parseFloat(paidInput.value) || 0;
    const due = Math.max(0, total - paid);
    dueDisplay.textContent = `${settings.currency || 'Rs.'} ${due.toLocaleString()}`;
    dueDisplay.className = due > 0 ? 'text-base font-bold text-rose-600' : 'text-base font-bold text-emerald-600';
  }

  totalInput.addEventListener('input', updateDueCalc);
  paidInput.addEventListener('input', updateDueCalc);

  document.getElementById('payAllBtn').addEventListener('click', () => {
    paidInput.value = totalInput.value;
    updateDueCalc();
  });

  document.getElementById('payZeroBtn').addEventListener('click', () => {
    paidInput.value = '0';
    updateDueCalc();
  });

  // Submit New Order
  document.getElementById('orderForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const custName = document.getElementById('orderCustName').value.trim();
    const custPhone = document.getElementById('orderCustPhone').value.trim();
    const items = document.getElementById('orderItems').value.trim();
    const total = parseFloat(document.getElementById('orderTotalAmount').value) || 0;
    const paid = parseFloat(document.getElementById('orderPaidAmount').value) || 0;
    const due = Math.max(0, total - paid);
    const method = document.getElementById('orderPaymentMethod').value;
    const date = document.getElementById('orderDate').value || new Date().toISOString().split('T')[0];
    const notesText = document.getElementById('orderNotes').value.trim();

    const newOrder = {
      id: 'ord_' + Date.now(),
      custName,
      custPhone,
      items,
      total,
      paid,
      due,
      method,
      date,
      notes: notesText,
      payments: paid > 0 ? [{ date, amount: paid, method }] : []
    };

    orders.unshift(newOrder);
    saveData();
    closeNewOrderModal();
    renderApp();
  });

  // Submit Collect Payment
  document.getElementById('collectPayForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const orderId = document.getElementById('collectOrderId').value;
    const payAmt = parseFloat(document.getElementById('collectAmount').value) || 0;
    const method = document.getElementById('collectMethod').value;
    const todayStr = new Date().toISOString().split('T')[0];

    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    if (payAmt > 0) {
      order.paid = (Number(order.paid) || 0) + payAmt;
      order.due = Math.max(0, (Number(order.total) || 0) - order.paid);
      if (!order.payments) order.payments = [];
      order.payments.push({
        date: todayStr,
        amount: payAmt,
        method
      });

      saveData();
      closeCollectModal();
      renderApp();
    }
  });

  // Submit Note
  document.getElementById('noteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const category = document.getElementById('noteCategory').value;
    const text = document.getElementById('noteText').value.trim();
    const todayStr = new Date().toISOString().split('T')[0];

    if (!text) return;

    notes.unshift({
      id: 'nt_' + Date.now(),
      category,
      text,
      date: todayStr
    });

    saveData();
    closeNewNoteModal();
    renderNotes();
  });

  // Settings Save
  document.getElementById('saveSettingsBtn').addEventListener('click', () => {
    settings.storeName = document.getElementById('settingStoreName').value.trim() || 'Mansoor Shoes';
    settings.currency = document.getElementById('settingCurrency').value;
    saveData();
    renderApp();
    alert('Settings saved successfully!');
  });

  // Data Export JSON
  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const backup = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      storeName: settings.storeName,
      settings,
      orders,
      notes
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mansoor_shoes_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Data Import JSON
  document.getElementById('importJsonFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (data.orders) orders = data.orders;
        if (data.notes) notes = data.notes;
        if (data.settings) settings = { ...settings, ...data.settings };
        saveData();
        renderApp();
        alert('Backup data restored successfully!');
      } catch (err) {
        alert('Invalid backup file. Please select a valid JSON backup.');
      }
    };
    reader.readAsText(file);
  });

  // Export CSV
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    let csv = 'Date,Customer Name,Phone,Shoe Items,Total Amount,Paid Amount,Remaining Due,Method,Notes\n';
    orders.forEach(o => {
      const row = [
        `"${o.date || ''}"`,
        `"${(o.custName || '').replace(/"/g, '""')}"`,
        `"${(o.custPhone || '').replace(/"/g, '""')}"`,
        `"${(o.items || '').replace(/"/g, '""')}"`,
        o.total || 0,
        o.paid || 0,
        o.due || 0,
        `"${o.method || ''}"`,
        `"${(o.notes || '').replace(/"/g, '""')}"`
      ];
      csv += row.join(',') + '\n';
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mansoor_shoes_orders_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Clear All Button
  document.getElementById('clearAllBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to delete ALL orders and notes? Make sure you have downloaded a backup first!')) {
      orders = [];
      notes = [];
      saveData();
      renderApp();
    }
  });

  // Setup Quick Calculator
  setupCalculator();
}

function setOrderFilter(filter) {
  activeOrderFilter = filter;
  document.querySelectorAll('.order-filter-pill').forEach(btn => {
    const isTarget = btn.getAttribute('data-filter') === filter;
    if (isTarget) {
      btn.className = 'order-filter-pill px-3 py-1.5 rounded-xl text-xs font-bold transition bg-indigo-600 text-white shadow-sm';
    } else {
      btn.className = 'order-filter-pill px-3 py-1.5 rounded-xl text-xs font-bold transition bg-slate-100 text-slate-700 hover:bg-slate-200';
    }
  });
  renderOrders();
}

// --- MODAL CONTROLLERS ---
function openNewOrderModal() {
  document.getElementById('orderForm').reset();
  document.getElementById('orderDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('orderDueDisplay').textContent = `${settings.currency || 'Rs.'} 0`;
  document.getElementById('newOrderModal').classList.remove('hidden');
}

function closeNewOrderModal() {
  document.getElementById('newOrderModal').classList.add('hidden');
}

window.openCollectModal = function(orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  const curr = settings.currency || 'Rs.';
  document.getElementById('collectOrderId').value = order.id;
  document.getElementById('collectCustomerName').textContent = `${order.custName} (${order.items})`;
  document.getElementById('collectCurrentDue').textContent = `${curr} ${Number(order.due).toLocaleString()}`;
  document.getElementById('collectAmount').value = order.due;
  document.getElementById('collectPayModal').classList.remove('hidden');
};

function closeCollectModal() {
  document.getElementById('collectPayModal').classList.add('hidden');
}

function openNewNoteModal() {
  document.getElementById('noteForm').reset();
  document.getElementById('noteModal').classList.remove('hidden');
}

function closeNewNoteModal() {
  document.getElementById('noteModal').classList.add('hidden');
}

// --- WHATSAPP SHARING ---
window.shareWhatsApp = function(orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order || !order.custPhone) return;

  const curr = settings.currency || 'Rs.';
  const store = settings.storeName || 'Mansoor Shoes';
  const isDue = (Number(order.due) || 0) > 0;

  let msg = `*${store} - Bill Receipt*\n`;
  msg += `--------------------------------\n`;
  msg += `👤 *Customer:* ${order.custName}\n`;
  msg += `👟 *Item:* ${order.items}\n`;
  msg += `📅 *Date:* ${order.date}\n`;
  msg += `💵 *Total Bill:* ${curr} ${Number(order.total).toLocaleString()}\n`;
  msg += `✅ *Amount Paid:* ${curr} ${Number(order.paid).toLocaleString()}\n`;

  if (isDue) {
    msg += `⚠️ *Remaining Balance (Due):* ${curr} ${Number(order.due).toLocaleString()}\n`;
    msg += `--------------------------------\n`;
    msg += `Kindly clear the pending balance at your earliest convenience. Thank you!`;
  } else {
    msg += `🎉 *Payment Status:* FULLY PAID\n`;
    msg += `--------------------------------\n`;
    msg += `Thank you for shopping with ${store}!`;
  }

  // Clean phone number (remove dashes and spaces)
  let cleanPhone = order.custPhone.replace(/[^0-9]/g, '');
  // If starts with 0 (e.g. 03001234567), change 0 to 92 for Pakistan
  if (cleanPhone.startsWith('0')) {
    cleanPhone = '92' + cleanPhone.substring(1);
  }

  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank');
};

// --- DELETE HANDLERS ---
window.deleteOrder = function(orderId) {
  if (confirm('Delete this order record?')) {
    orders = orders.filter(o => o.id !== orderId);
    saveData();
    renderApp();
  }
};

window.deleteNote = function(noteId) {
  if (confirm('Delete this note?')) {
    notes = notes.filter(n => n.id !== noteId);
    saveData();
    renderNotes();
  }
};

// --- QUICK COUNTER CALCULATOR ---
function setupCalculator() {
  const modal = document.getElementById('quickCalcModal');
  const screen = document.getElementById('calcScreen');
  let currentExpr = '0';

  document.getElementById('calcToggleBtn').addEventListener('click', () => {
    modal.classList.remove('hidden');
  });

  document.getElementById('closeCalcBtn').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  document.querySelectorAll('.calc-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-val');

      if (val === 'C') {
        currentExpr = '0';
      } else if (val === '=') {
        try {
          // Safe evaluate simple arithmetic only
          if (/^[\d+\-*/. ]+$/.test(currentExpr)) {
            currentExpr = String(Function(`'use strict'; return (${currentExpr})`)());
          }
        } catch (e) {
          currentExpr = 'Error';
        }
      } else {
        if (currentExpr === '0' && val !== '.') {
          currentExpr = val;
        } else {
          currentExpr += val;
        }
      }
      screen.textContent = currentExpr;
    });
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// --- PWA INSTALL PROMPT CONTROLLER ---
function setupInstallPrompt() {
  const installBtn = document.getElementById('installAppBtn');
  const banner = document.getElementById('installBanner');
  const bannerBtn = document.getElementById('installBannerBtn');
  const dismissBtn = document.getElementById('dismissInstallBanner');
  const guideModal = document.getElementById('installGuideModal');
  const closeGuideBtn = document.getElementById('closeInstallGuideBtn');
  const gotItBtn = document.getElementById('gotItInstallBtn');

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if (isStandalone) {
    if (installBtn) installBtn.classList.add('hidden');
    if (banner) banner.classList.add('hidden');
    return;
  }

  // Show install button in header and banner
  if (installBtn) installBtn.classList.remove('hidden');
  if (banner && !sessionStorage.getItem('dismiss_install_banner')) {
    banner.classList.remove('hidden');
  }

  // Capture Chromium install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
    if (banner && !sessionStorage.getItem('dismiss_install_banner')) {
      banner.classList.remove('hidden');
    }
  });

  function handleInstallClick() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice.outcome === 'accepted') {
          if (banner) banner.classList.add('hidden');
          if (installBtn) installBtn.classList.add('hidden');
        }
        deferredInstallPrompt = null;
      });
    } else {
      // Show step-by-step modal for iOS / manual browsers
      if (guideModal) guideModal.classList.remove('hidden');
    }
  }

  if (installBtn) installBtn.addEventListener('click', handleInstallClick);
  if (bannerBtn) bannerBtn.addEventListener('click', handleInstallClick);

  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      if (banner) banner.classList.add('hidden');
      sessionStorage.setItem('dismiss_install_banner', 'true');
    });
  }

  if (closeGuideBtn) {
    closeGuideBtn.addEventListener('click', () => {
      if (guideModal) guideModal.classList.add('hidden');
    });
  }

  if (gotItBtn) {
    gotItBtn.addEventListener('click', () => {
      if (guideModal) guideModal.classList.add('hidden');
    });
  }
}
