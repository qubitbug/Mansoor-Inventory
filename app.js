// ========================================================
// Mansoor Shoes - Calendar Diary, Khata & Transactions App
// ========================================================

// App State
let orders = [];
let notes = [];
let customers = [];
let articles = [];
let settings = {
  storeName: 'Mansoor Shoes',
  currency: 'Rs.'
};

const now = new Date();
let selectedDate = formatDateYMD(now);
let viewYear = now.getFullYear();
let viewMonth = now.getMonth(); // 0-indexed
let activeTab = 'tab-diary';
let activeKhataFilter = 'all';
let deferredInstallPrompt = null;

// Storage Keys
const STORAGE_KEYS = {
  ORDERS: 'mansoor_shoes_orders_v2',
  NOTES: 'mansoor_shoes_notes_v2',
  CUSTOMERS: 'mansoor_shoes_customers_v1',
  ARTICLES: 'mansoor_shoes_articles_v1',
  SETTINGS: 'mansoor_shoes_settings_v2'
};

// --- Lifecycle ---
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  setupEventListeners();
  renderCalendar();
  renderDaySheet();
  renderKhata();
  renderSummary();
  updateCustomersCountBadge();
  updateSettingsUI();
  registerServiceWorker();
});

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { });
    });
  }
}

// --- Persistence ---
function loadData() {
  try {
    const savedOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
    const savedNotes = localStorage.getItem(STORAGE_KEYS.NOTES);
    const savedCustomers = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    const savedArticles = localStorage.getItem(STORAGE_KEYS.ARTICLES);
    const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);

    if (savedOrders) orders = JSON.parse(savedOrders);
    if (savedNotes) notes = JSON.parse(savedNotes);
    if (savedCustomers) customers = JSON.parse(savedCustomers);
    if (savedArticles) articles = JSON.parse(savedArticles);
    if (savedSettings) settings = { ...settings, ...JSON.parse(savedSettings) };

    syncCustomersFromOrders();
  } catch (e) {
    console.error('Error loading data:', e);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    localStorage.setItem(STORAGE_KEYS.ARTICLES, JSON.stringify(articles));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving data:', e);
  }
}

// --- TAB SWITCHING ---
function switchTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById(tabId);
  if (target) target.classList.remove('hidden');

  // Update navigation styling
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isTarget = btn.getAttribute('data-tab') === tabId;
    btn.classList.toggle('text-indigo-600', isTarget);
    btn.classList.toggle('text-slate-400', !isTarget);
    btn.querySelector('span').classList.toggle('font-bold', isTarget);
    btn.querySelector('span').classList.toggle('font-semibold', !isTarget);
  });

  if (tabId === 'tab-diary') {
    renderCalendar();
    renderDaySheet();
  } else if (tabId === 'tab-khata') {
    renderKhata();
  } else if (tabId === 'tab-summary') {
    renderSummary();
  }
}

// ==========================================
// 1. CALENDAR LOGIC & RENDERING
// ==========================================
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function renderCalendar() {
  renderDiaryCustomers();
  return;
  const monthYearLabel = document.getElementById('calendarMonthYear');
  monthYearLabel.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;

  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';

  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sun, 1 is Mon
  // Convert so Monday is 0, Sunday is 6
  const startOffset = (firstDayIndex === 0 ? 6 : firstDayIndex - 1);
  const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

  const todayStr = formatDateYMD(new Date());

  // Empty cells before day 1
  for (let i = 0; i < startOffset; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'h-11 rounded-xl opacity-20 pointer-events-none';
    grid.appendChild(emptyCell);
  }

  // Days 1..totalDays
  for (let day = 1; day <= totalDays; day++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isSelected = (dateStr === selectedDate);
    const isToday = (dateStr === todayStr);

    // Check transactions for this date
    const dayOrders = orders.filter(o => o.date === dateStr);
    const hasOrders = dayOrders.length > 0;
    const hasDue = dayOrders.some(o => (Number(o.due) || 0) > 0);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `h-11 flex flex-col items-center justify-center rounded-2xl relative transition active:scale-95 ${isSelected
        ? 'bg-indigo-600 text-white font-extrabold shadow-md ring-2 ring-indigo-400'
        : isToday
          ? 'bg-indigo-50/80 text-indigo-700 font-bold border border-indigo-200'
          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold'
      }`;

    // Day number
    let innerHTML = `<span class="text-xs leading-none">${day}</span>`;

    // Indicators (colored dot / badge)
    if (hasOrders) {
      if (isSelected) {
        innerHTML += `<span class="w-1.5 h-1.5 rounded-full mt-1 bg-white"></span>`;
      } else if (hasDue) {
        innerHTML += `<span class="w-1.5 h-1.5 rounded-full mt-1 bg-rose-500 ring-2 ring-white"></span>`;
      } else {
        innerHTML += `<span class="w-1.5 h-1.5 rounded-full mt-1 bg-emerald-500 ring-2 ring-white"></span>`;
      }
    }

    btn.innerHTML = innerHTML;

    btn.addEventListener('click', () => {
      selectedDate = dateStr;
      renderCalendar();
      renderDaySheet();
    });

    grid.appendChild(btn);
  }

  updateKhataBadge();
}

// ==========================================
// 2. SELECTED DAY DIARY SHEET
// ==========================================
function renderDaySheet() {
  renderDiaryCustomers();
  return;
  const curr = settings.currency || 'Rs.';
  const dayOrders = orders.filter(o => o.date === selectedDate);

  // Format header title
  const dateObj = new Date(selectedDate + 'T00:00:00');
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const formattedDate = dateObj.toLocaleDateString('en-US', options);

  const todayStr = formatDateYMD(new Date());
  const isToday = (selectedDate === todayStr);

  document.getElementById('selectedDateTitle').textContent = isToday ? `Today (${formattedDate})` : formattedDate;
  document.getElementById('selectedDateSubtitle').textContent = `${dayOrders.length} transaction(s) recorded`;

  // Calculate day financial numbers
  let totalSales = 0;
  let totalPaid = 0;
  let totalDue = 0;

  dayOrders.forEach(o => {
    totalSales += (Number(o.total) || 0);
    totalPaid += (Number(o.paid) || 0);
    totalDue += (Number(o.due) || 0);
  });

  document.getElementById('dayTotalSales').textContent = `${curr} ${totalSales.toLocaleString()}`;
  document.getElementById('dayTotalPaid').textContent = `${curr} ${totalPaid.toLocaleString()}`;
  document.getElementById('dayTotalDue').textContent = `${curr} ${totalDue.toLocaleString()}`;

  // Render list of transaction cards
  const container = document.getElementById('dayTransactionsList');
  container.innerHTML = '';

  if (dayOrders.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
        <svg class="w-10 h-10 mx-auto text-slate-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
        </svg>
        <p class="text-xs font-bold text-slate-600">No transactions for this date</p>
        <p class="text-[11px] text-slate-400 mt-0.5">Tap "+ Add Entry for Date" to record customer orders or payments.</p>
      </div>
    `;
    return;
  }

  // Render transaction cards
  dayOrders.forEach(o => {
    const isDue = (Number(o.due) || 0) > 0;
    const isPayable = (o.type === 'payable');
    const card = document.createElement('div');
    card.className = `p-4 rounded-2xl border transition shadow-sm ${!isDue ? 'bg-white border-slate-100' : isPayable ? 'bg-emerald-50/30 border-emerald-200' : 'bg-rose-50/30 border-rose-200'
      }`;

    let statusBadge = '';
    if (!isDue) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Settled / Paid</span>';
    } else if (isPayable) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">You Owe</span>';
    } else {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">Customer Owes</span>';
    }

    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h4 class="font-extrabold text-slate-800 text-sm">${escapeHtml(o.custName)}</h4>
            ${statusBadge}
          </div>

          ${o.custPhone ? `
            <a href="tel:${escapeHtml(o.custPhone)}" class="text-xs text-slate-500 hover:text-indigo-600 flex items-center gap-1 mt-0.5 font-medium">
              <svg class="w-3.5 h-3.5 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"/>
              </svg>
              ${escapeHtml(o.custPhone)}
            </a>
          ` : ''}
        </div>

        <div class="text-right">
          <div class="text-xs text-slate-500 font-medium">Total: <span class="font-extrabold text-slate-900">${curr} ${Number(o.total).toLocaleString()}</span></div>
          <div class="text-xs text-emerald-600 font-semibold mt-0.5">Paid: ${curr} ${Number(o.paid).toLocaleString()}</div>
          <div class="text-xs ${isDue ? (isPayable ? 'text-emerald-700 font-black' : 'text-rose-600 font-black') : 'text-slate-400 font-medium'} mt-0.5">
            ${isDue ? (isPayable ? `You Owe: ${curr} ${Number(o.due).toLocaleString()}` : `Due: ${curr} ${Number(o.due).toLocaleString()}`) : 'Remaining: 0'}
          </div>
        </div>
      </div>

      ${o.notes ? `<p class="text-[11px] text-slate-600 bg-white/80 p-2 rounded-xl mt-2.5 border border-slate-100 italic">“${escapeHtml(o.notes)}”</p>` : ''}
      ${renderCardLastActivity(o)}

      <!-- Actions -->
      <div class="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 gap-2 flex-wrap">
        <div class="flex items-center gap-1.5">
          ${isDue ? `
            <button onclick="openCollectModal('${o.id}')" class="px-3 py-1.5 ${isPayable ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'} text-white font-bold text-xs rounded-xl shadow-sm active:scale-95 transition flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg> ${isPayable ? 'Pay Due' : 'Collect Due'}
            </button>
          ` : `
            <span class="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Settled
            </span>
          `}
          ${o.custPhone ? `
            <button onclick="shareWhatsApp('${o.id}')" class="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl active:scale-95 transition flex items-center gap-1">
              WhatsApp
            </button>
          ` : ''}
        </div>

        <div class="flex items-center gap-1.5">
          <button onclick="openLogModal('${o.id}')" class="px-2.5 py-1.5 text-slate-600 hover:text-indigo-700 bg-slate-100/80 hover:bg-indigo-50 rounded-xl text-xs font-bold transition flex items-center gap-1 active:scale-95" title="View History & Logs">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Logs${(o.logs && o.logs.length) ? ` (${o.logs.length})` : ''}
          </button>
          <button onclick="openEditOrderModal('${o.id}')" class="px-2.5 py-1.5 text-slate-600 hover:text-indigo-700 bg-slate-100/80 hover:bg-indigo-50 rounded-xl text-xs font-bold transition flex items-center gap-1 active:scale-95" title="Edit Entry">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            Edit
          </button>
          <button onclick="deleteOrder('${o.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition" title="Delete Entry">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>
      </div>
    `;

    container.appendChild(card);
  });
}

// ==========================================
// 3. KHATA (ALL RECORDS & DUE TRACKER)
// ==========================================
function getCustomerAccount(custName, excludeOrderId) {
  const key = (custName || '').trim().toLowerCase();
  const custOrders = key
    ? orders.filter(o => (o.custName || '').trim().toLowerCase() === key && (!excludeOrderId || o.id !== excludeOrderId))
    : [];

  let buyingTotal = 0;
  let buyingPaid = 0;
  let returnTotal = 0;
  let returnPaid = 0;

  custOrders.forEach(o => {
    const t = Number(o.total) || 0;
    const p = Number(o.paid) || 0;
    if (o.type === 'payable') {
      returnTotal += t;
      returnPaid += p;
    } else {
      buyingTotal += t;
      buyingPaid += p;
    }
  });

  // Net Goods Value = Buying Total - Return Total
  const netTotal = buyingTotal - returnTotal;
  // Net Cash Received by shop = Buying Paid - Return Refunded
  const netPaid = buyingPaid - returnPaid;
  // Net Balance = Net Total - Net Paid
  // > 0 : Customer owes shopowner (Pending Due)
  // < 0 : Shopowner owes customer (Return / Credit Pending)
  // = 0 : Completely Settled
  const netBalance = netTotal - netPaid;

  return {
    custOrders,
    buyingTotal,
    buyingPaid,
    returnTotal,
    returnPaid,
    netTotal,
    netPaid,
    netBalance
  };
}

function getUniqueCustomerAccountBalances() {
  const seen = new Map();
  orders.forEach(o => {
    const key = (o.custName || '').trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.set(key, o.custName.trim());
    }
  });
  const list = [];
  seen.forEach((displayName, key) => {
    const acct = getCustomerAccount(displayName);
    list.push({ key, name: displayName, ...acct });
  });
  return list;
}

function formatAccountBalanceLabel(netBalance, curr) {
  const c = curr || settings.currency || 'Rs.';
  if (netBalance > 0) return `Due: ${c} ${netBalance.toLocaleString()}`;
  if (netBalance < 0) return `Return/Credit: ${c} ${Math.abs(netBalance).toLocaleString()}`;
  return 'Settled (Rs. 0)';
}

function renderKhata() {
  const curr = settings.currency || 'Rs.';
  const searchInput = document.getElementById('khataSearchInput');
  const searchVal = (searchInput ? searchInput.value : '').toLowerCase().trim();

  // Compute net totals per unique customer so Buying & Return offset properly
  let totalPayable = 0;
  let payableCount = 0;
  let totalReceivable = 0;
  let receivableCount = 0;

  const accountBalances = getUniqueCustomerAccountBalances();
  accountBalances.forEach(acct => {
    if (acct.netBalance > 0) {
      totalReceivable += acct.netBalance;
      receivableCount++;
    } else if (acct.netBalance < 0) {
      totalPayable += Math.abs(acct.netBalance);
      payableCount++;
    }
  });

  const payableEl = document.getElementById('khataTotalPayable');
  if (payableEl) payableEl.textContent = `${curr} ${totalPayable.toLocaleString()}`;
  const payableCountEl = document.getElementById('khataPayableCount');
  if (payableCountEl) payableCountEl.textContent = `${payableCount} customer(s) with pending refund`;

  const totalDuesEl = document.getElementById('khataTotalDues');
  if (totalDuesEl) totalDuesEl.textContent = `${curr} ${totalReceivable.toLocaleString()}`;
  const duesCountEl = document.getElementById('khataDuesCount');
  if (duesCountEl) duesCountEl.textContent = `${receivableCount} customer(s) with pending balance`;

  // Count filters (if filter pills exist in DOM)
  let countSettled = orders.filter(o => (Number(o.due) || 0) <= 0).length;
  const countAllEl = document.getElementById('khataCountAll');
  if (countAllEl) countAllEl.textContent = orders.length;
  const countPayableEl = document.getElementById('khataCountPayable');
  if (countPayableEl) countPayableEl.textContent = payableCount;
  const countDueEl = document.getElementById('khataCountDue');
  if (countDueEl) countDueEl.textContent = receivableCount;
  const countPaidEl = document.getElementById('khataCountPaid');
  if (countPaidEl) countPaidEl.textContent = countSettled;

  updateKhataBadge();

  // Filter
  let filtered = orders.filter(o => {
    const isDue = (Number(o.due) || 0) > 0;
    const isPayable = (o.type === 'payable');
    if (activeKhataFilter === 'payable' && (!isDue || !isPayable)) return false;
    if (activeKhataFilter === 'due' && (!isDue || isPayable)) return false;
    if (activeKhataFilter === 'paid' && isDue) return false;

    if (searchVal) {
      const matchName = (o.custName || '').toLowerCase().includes(searchVal);
      const matchPhone = (o.custPhone || '').toLowerCase().includes(searchVal);
      return matchName || matchPhone;
    }
    return true;
  });

  // Sort: Dues first, then latest date
  filtered.sort((a, b) => {
    const dueA = Number(a.due) || 0;
    const dueB = Number(b.due) || 0;
    if (dueA > 0 && dueB <= 0) return -1;
    if (dueB > 0 && dueA <= 0) return 1;
    return new Date(b.date) - new Date(a.date);
  });

  const listEl = document.getElementById('khataRecordsList');
  if (!listEl) {
    renderKhataDateLogs();
    return;
  }
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100 text-slate-400">
        <p class="text-sm font-semibold text-slate-600">No records found</p>
        <p class="text-xs text-slate-400 mt-1">Record transactions from the Diary tab.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(o => {
    const isDue = (Number(o.due) || 0) > 0;
    const isPayable = (o.type === 'payable');
    const card = document.createElement('div');
    card.className = `bg-white rounded-2xl p-4 shadow-sm border transition ${!isDue ? 'border-slate-100' : isPayable ? 'border-emerald-200 bg-emerald-50/20' : 'border-rose-200 bg-rose-50/20'
      }`;

    let statusBadge = '';
    if (!isDue) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Settled</span>';
    } else if (isPayable) {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">You Owe</span>';
    } else {
      statusBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">Customer Owes</span>';
    }

    card.innerHTML = `
      <div class="flex items-start justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h4 class="font-extrabold text-slate-800 text-sm">${escapeHtml(o.custName)}</h4>
            ${statusBadge}
          </div>
          ${o.custPhone ? `<p class="text-xs text-slate-500 mt-0.5">${escapeHtml(o.custPhone)}</p>` : ''}
        </div>
        <div class="text-right">
          <p class="text-[10px] text-slate-400 font-medium">${escapeHtml(o.date)}</p>
          <div class="text-xs text-slate-600 mt-0.5">Total: <span class="font-bold text-slate-900">${curr} ${Number(o.total).toLocaleString()}</span></div>
          <div class="text-xs ${isDue ? (isPayable ? 'text-emerald-700 font-extrabold' : 'text-rose-600 font-extrabold') : 'text-emerald-600 font-bold'}">
            ${isDue ? (isPayable ? `You Owe: ${curr} ${Number(o.due).toLocaleString()}` : `Due: ${curr} ${Number(o.due).toLocaleString()}`) : `Paid: ${curr} ${Number(o.paid).toLocaleString()}`}
          </div>
        </div>
      </div>

      ${renderCardLastActivity(o)}

      <div class="flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-100 gap-2 flex-wrap">
        <button onclick="jumpToDate('${o.date}')" class="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
          <span>📅 View on Diary</span>
        </button>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${isDue ? `
            <button onclick="openCollectModal('${o.id}')" class="px-2.5 py-1 ${isPayable ? 'bg-emerald-600' : 'bg-rose-600'} text-white font-bold text-xs rounded-lg active:scale-95 transition">
              ${isPayable ? 'Pay Due' : 'Collect Due'}
            </button>
          ` : ''}
          ${o.custPhone ? `
            <button onclick="shareWhatsApp('${o.id}')" class="px-2 py-1 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-lg active:scale-95 transition">
              WhatsApp
            </button>
          ` : ''}
          <button onclick="openLogModal('${o.id}')" class="px-2 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 font-bold text-xs rounded-lg active:scale-95 transition flex items-center gap-1" title="View History & Logs">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Logs${(o.logs && o.logs.length) ? ` (${o.logs.length})` : ''}
          </button>
          <button onclick="openEditOrderModal('${o.id}')" class="px-2 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 font-bold text-xs rounded-lg active:scale-95 transition flex items-center gap-1" title="Edit Entry">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            Edit
          </button>
        </div>
      </div>
    `;

    listEl.appendChild(card);
  });

  renderKhataDateLogs();
}

function renderKhataDateLogs() {
  const container = document.getElementById('khataDateLogsContainer');
  const picker = document.getElementById('khataDatePicker');
  if (!container || !picker) return;

  const targetDate = picker.value || formatDateYMD(new Date());
  const curr = settings.currency || 'Rs.';
  const matchedLogs = [];

  orders.forEach(o => {
    const isPayable = (o.type === 'payable');
    const due = Number(o.due) || 0;
    const logs = (o.logs && o.logs.length > 0) ? o.logs : [{
      timestamp: o.date,
      action: due > 0 ? 'created' : 'cleared',
      text: `Total: ${curr} ${Number(o.total).toLocaleString()}, Paid: ${curr} ${Number(o.paid).toLocaleString()}`
    }];

    logs.forEach(l => {
      let logDate = '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(l.timestamp || '')) {
        logDate = l.timestamp;
      } else if (l.timestamp) {
        const d = new Date(l.timestamp);
        if (!isNaN(d.getTime())) logDate = formatDateYMD(d);
      }
      if (logDate === targetDate) {
        matchedLogs.push({
          order: o,
          isPayable,
          due,
          timestamp: l.timestamp,
          action: l.action,
          text: l.text
        });
      }
    });
  });

  matchedLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  container.innerHTML = '';
  if (matchedLogs.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 text-center py-3 bg-slate-50 rounded-xl">No buying or return activity on ${escapeHtml(targetDate)}.</p>`;
    return;
  }

  const badgeCls = {
    created: 'bg-indigo-100 text-indigo-700',
    payment: 'bg-sky-100 text-sky-700',
    edited: 'bg-amber-100 text-amber-800',
    cleared: 'bg-emerald-100 text-emerald-800'
  };

  matchedLogs.forEach(item => {
    const o = item.order;
    const custAcct = getCustomerAccount(o.custName);
    const netBal = custAcct.netBalance;
    const balClass = netBal > 0 ? 'text-rose-600' : netBal < 0 ? 'text-emerald-700' : 'text-emerald-600';
    const balText = netBal > 0
      ? `Due: ${curr} ${netBal.toLocaleString()}`
      : netBal < 0
        ? `Return: ${curr} ${Math.abs(netBal).toLocaleString()}`
        : 'Settled';

    const div = document.createElement('div');
    div.className = `p-2.5 rounded-xl border text-xs ${item.isPayable ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'}`;
    div.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="font-extrabold text-slate-900 truncate">${escapeHtml(o.custName)}</span>
          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full ${item.isPayable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}">${item.isPayable ? 'Return' : 'Buying'}</span>
          <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase ${badgeCls[item.action] || badgeCls.edited}">${escapeHtml(item.action || 'log')}</span>
        </div>
        <span class="text-[10px] font-bold shrink-0 ${balClass}">
          ${balText}
        </span>
      </div>
      <div class="flex items-center justify-between gap-2 mt-1">
        <p class="text-[11px] text-slate-600 leading-snug">${escapeHtml(item.text)}</p>
        <span class="text-[10px] text-slate-400 shrink-0">${escapeHtml(formatLogDateTime(item.timestamp))}</span>
      </div>
    `;
    container.appendChild(div);
  });
}

function updateKhataBadge() {
  const duesCount = getUniqueCustomerAccountBalances().filter(a => a.netBalance !== 0).length;
  const badge = document.getElementById('navDueBadge');
  if (!badge) return;
  if (duesCount > 0) {
    badge.textContent = duesCount;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

window.jumpToDate = function (dateStr) {
  selectedDate = dateStr;
  const parts = dateStr.split('-');
  viewYear = parseInt(parts[0]);
  viewMonth = parseInt(parts[1]) - 1;
  switchTab('tab-diary');
};

// ==========================================
// 4. SUMMARY & DAILY NOTES
// ==========================================
function renderSummary() {
  const curr = settings.currency || 'Rs.';

  let totalSales = 0;
  let totalCollected = 0;

  orders.forEach(o => {
    const t = Number(o.total) || 0;
    const p = Number(o.paid) || 0;
    if (o.type === 'payable') {
      totalSales -= t;
      totalCollected -= p;
    } else {
      totalSales += t;
      totalCollected += p;
    }
  });

  document.getElementById('summarySales').textContent = `${curr} ${Math.max(0, totalSales).toLocaleString()}`;
  document.getElementById('summarySalesSub').textContent = `${orders.length} total transactions recorded`;
  document.getElementById('summaryCollected').textContent = `${curr} ${Math.max(0, totalCollected).toLocaleString()}`;

  renderNotes();
}

function renderNotes() {
  const container = document.getElementById('notesList');
  container.innerHTML = '';

  if (notes.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
        <p class="text-xs font-semibold text-slate-500">No notes written</p>
        <p class="text-[10px] text-slate-400 mt-0.5">Use "+ Add Note" to save supplier numbers and reminders.</p>
      </div>
    `;
    return;
  }

  notes.forEach(nt => {
    let catBadge = 'bg-slate-100 text-slate-700';
    if (nt.category === 'Supplier') catBadge = 'bg-indigo-100 text-indigo-700';
    if (nt.category === 'Expense') catBadge = 'bg-amber-100 text-amber-800';
    if (nt.category === 'Urgent') catBadge = 'bg-rose-100 text-rose-700';

    const card = document.createElement('div');
    card.className = 'p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5';
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${catBadge}">
          ${escapeHtml(nt.category || 'General')}
        </span>
        <div class="flex items-center gap-2">
          <span class="text-[10px] text-slate-400">${escapeHtml(nt.date || '')}</span>
          <button onclick="deleteNote('${nt.id}')" class="text-slate-400 hover:text-rose-600 transition">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <p class="text-xs text-slate-700 font-medium whitespace-pre-line leading-relaxed">${escapeHtml(nt.text)}</p>
    `;
    container.appendChild(card);
  });
}

// ==========================================
// 5. EVENT LISTENERS
// ==========================================
function setupEventListeners() {
  // Navigation
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
  });

  // Diary Customers List Controls
  const diaryCustSearch = document.getElementById('diaryCustomerSearchInput');
  if (diaryCustSearch) diaryCustSearch.addEventListener('input', () => renderDiaryCustomers());
  const diaryAddCustBtn = document.getElementById('diaryAddCustomerBtn');
  if (diaryAddCustBtn) diaryAddCustBtn.addEventListener('click', () => openNewCustomerModal(false));

  // Add Transaction Buttons
  document.getElementById('navAddBtn').addEventListener('click', () => {
    reopenCustomerDetailId = null;
    openNewOrderModal(selectedDate);
  });
  document.getElementById('addNoteBtn').addEventListener('click', () => openNewNoteModal());

  // Modal Closers
  document.getElementById('closeOrderModalBtn').addEventListener('click', () => {
    reopenCustomerDetailId = null;
    closeNewOrderModal();
  });
  document.getElementById('closeCollectModalBtn').addEventListener('click', () => {
    reopenCustomerDetailId = null;
    closeCollectModal();
  });
  document.getElementById('closeNoteModalBtn').addEventListener('click', () => closeNewNoteModal());
  const closeLogBtn = document.getElementById('closeLogModalBtn');
  if (closeLogBtn) closeLogBtn.addEventListener('click', () => closeLogModal());
  const closeLogFooterBtn = document.getElementById('closeLogModalFooterBtn');
  if (closeLogFooterBtn) closeLogFooterBtn.addEventListener('click', () => closeLogModal());

  // Khata Filters & Search
  document.querySelectorAll('.khata-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      activeKhataFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('.khata-filter-pill').forEach(b => {
        b.className = (b.getAttribute('data-filter') === activeKhataFilter)
          ? 'khata-filter-pill px-3 py-1.5 rounded-xl text-xs font-bold transition bg-indigo-600 text-white shadow-sm'
          : 'khata-filter-pill px-3 py-1.5 rounded-xl text-xs font-bold transition bg-slate-100 text-slate-700 hover:bg-slate-200';
      });
      renderKhata();
    });
  });

  const khataSearchEl = document.getElementById('khataSearchInput');
  if (khataSearchEl) khataSearchEl.addEventListener('input', () => renderKhata());

  const khataDatePicker = document.getElementById('khataDatePicker');
  if (khataDatePicker) {
    khataDatePicker.value = formatDateYMD(new Date());
    khataDatePicker.addEventListener('change', () => renderKhataDateLogs());
  }
  const khataDateTodayBtn = document.getElementById('khataDateTodayBtn');
  if (khataDateTodayBtn) {
    khataDateTodayBtn.addEventListener('click', () => {
      if (khataDatePicker) khataDatePicker.value = formatDateYMD(new Date());
      renderKhataDateLogs();
    });
  }

  // Customers Directory & New Customer Modal
  const openCustBtn = document.getElementById('openCustomersModalBtn');
  if (openCustBtn) openCustBtn.addEventListener('click', () => openCustomersModal());
  const closeCustBtn = document.getElementById('closeCustomersModalBtn');
  if (closeCustBtn) closeCustBtn.addEventListener('click', () => closeCustomersModal());
  const custSearchInput = document.getElementById('customerSearchInput');
  if (custSearchInput) custSearchInput.addEventListener('input', () => renderCustomersList());
  const openAddCustBtn = document.getElementById('openAddCustomerModalBtn');
  if (openAddCustBtn) openAddCustBtn.addEventListener('click', () => openNewCustomerModal(false));
  const custModalAddBtn = document.getElementById('customersModalAddBtn');
  if (custModalAddBtn) custModalAddBtn.addEventListener('click', () => openNewCustomerModal(false));
  const openNewCustFromOrderBtn = document.getElementById('openNewCustomerFromOrderBtn');
  if (openNewCustFromOrderBtn) openNewCustFromOrderBtn.addEventListener('click', () => openNewCustomerModal(true));
  const closeNewCustBtn = document.getElementById('closeNewCustomerModalBtn');
  if (closeNewCustBtn) closeNewCustBtn.addEventListener('click', () => closeNewCustomerModal());
  const closeCustDetailBtn = document.getElementById('closeCustomerDetailBtn');
  if (closeCustDetailBtn) closeCustDetailBtn.addEventListener('click', () => closeCustomerDetailModal());
  const backToCustBtn = document.getElementById('backToCustomersBtn');
  if (backToCustBtn) backToCustBtn.addEventListener('click', () => {
    closeCustomerDetailModal();
    if (activeTab !== 'tab-diary') switchTab('tab-diary');
  });
  const custDetailAddBtn = document.getElementById('custDetailAddTxBtn');
  if (custDetailAddBtn) custDetailAddBtn.addEventListener('click', () => {
    if (activeDetailCustomerId) {
      reopenCustomerDetailId = activeDetailCustomerId;
      closeCustomerDetailModal();
      window.selectCustomerForTransaction(activeDetailCustomerId);
    }
  });

  const orderCustSelect = document.getElementById('orderCustomerSelect');
  if (orderCustSelect) {
    orderCustSelect.addEventListener('change', (e) => {
      const cId = e.target.value;
      if (!cId) {
        if (window.updateOrderDuePreview) window.updateOrderDuePreview();
        return;
      }
      const cust = customers.find(c => c.id === cId);
      if (cust) {
        document.getElementById('orderCustName').value = cust.name || '';
        document.getElementById('orderCustPhone').value = cust.phone || '';
        if (window.updateOrderDuePreview) window.updateOrderDuePreview();
      }
    });
  }

  const orderCustNameEl = document.getElementById('orderCustName');
  if (orderCustNameEl) {
    orderCustNameEl.addEventListener('input', () => {
      if (window.updateOrderDuePreview) window.updateOrderDuePreview();
    });
  }

  const newCustForm = document.getElementById('newCustomerForm');
  if (newCustForm) {
    newCustForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('newCustName').value.trim();
      const phone = document.getElementById('newCustPhone').value.trim();
      if (!name) return;

      const cust = upsertCustomer(name, phone);
      saveData();
      updateCustomersCountBadge();
      populateCustomerSelect(cust.id);
      renderCustomersList();
      renderDiaryCustomers();
      closeNewCustomerModal();

      if (addingCustomerFromOrder) {
        document.getElementById('orderCustName').value = cust.name;
        document.getElementById('orderCustPhone').value = cust.phone || '';
        const sel = document.getElementById('orderCustomerSelect');
        if (sel) sel.value = cust.id;
        if (window.updateOrderDuePreview) window.updateOrderDuePreview();
      }
    });
  }

  // New Article Modal & Multi-Article Selection
  const orderArtSelect = document.getElementById('orderArticleSelect');
  if (orderArtSelect) {
    orderArtSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val) return;
      addSelectedArticle(val);
      e.target.value = '';
    });
  }
  const openNewArtBtn = document.getElementById('openNewArticleFromOrderBtn');
  if (openNewArtBtn) openNewArtBtn.addEventListener('click', () => openNewArticleModal());
  const closeNewArtBtn = document.getElementById('closeNewArticleModalBtn');
  if (closeNewArtBtn) closeNewArtBtn.addEventListener('click', () => closeNewArticleModal());
  const newArtForm = document.getElementById('newArticleForm');
  if (newArtForm) {
    newArtForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('newArticleName').value.trim();
      if (!name) return;
      const art = upsertArticle(name);
      saveData();
      populateArticleSelect('');
      addSelectedArticle(art.name);
      closeNewArticleModal();
    });
  }

  // Transaction Type Toggle (Receivable vs Payable)
  const typeReceivableBtn = document.getElementById('typeReceivableBtn');
  const typePayableBtn = document.getElementById('typePayableBtn');
  const typeToggleBar = document.getElementById('typeToggleBar');
  const orderTypeInput = document.getElementById('orderType');
  const partyLabel = document.getElementById('orderPartyLabel');
  const partyInput = document.getElementById('orderCustName');
  const modalCard = document.getElementById('newOrderModalCard');
  const modalHeader = document.getElementById('newOrderModalHeader');
  const modalTitle = document.getElementById('newOrderModalTitle');
  const modalSubtitle = document.getElementById('newOrderModalSubtitle');
  const orderForm = document.getElementById('orderForm');
  const moneySection = document.getElementById('orderMoneySection');
  const totalLabel = document.getElementById('orderTotalLabel');
  const paidLabel = document.getElementById('orderPaidLabel');
  const dueLabel = document.getElementById('orderDueLabel');
  const submitBtn = document.getElementById('orderSubmitBtn');

  window.setOrderType = function (type) {
    if (!orderTypeInput) return;
    orderTypeInput.value = type;
    const isEditing = !!(document.getElementById('editOrderId')?.value);

    // Helper to swap input borders & focus rings
    const formInputs = orderForm ? orderForm.querySelectorAll('input:not([type="hidden"]), select') : [];
    const formLabels = orderForm ? orderForm.querySelectorAll('label') : [];

    if (type === 'payable') {
      // Emerald / Green Theme for "I Owe Others"
      if (modalCard) {
        modalCard.className = 'bg-emerald-50 text-emerald-950 rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border-2 border-emerald-400 transition-all duration-200';
      }
      if (modalHeader) {
        modalHeader.className = 'p-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-center justify-between transition-colors shadow-sm';
      }
      if (modalTitle) modalTitle.textContent = isEditing ? 'Edit: Return (Shoes Returned)' : 'Return (Shoes Returned)';
      if (modalSubtitle) modalSubtitle.textContent = isEditing ? 'Update details for this return entry' : 'Record returned shoes & refund amount';
      if (orderForm) {
        orderForm.className = 'p-4 space-y-3 overflow-y-auto flex-1 bg-emerald-50 transition-colors';
      }

      if (typeToggleBar) {
        typeToggleBar.className = 'grid grid-cols-2 gap-2 bg-emerald-200/70 p-1.5 rounded-2xl transition-colors';
      }

      if (typePayableBtn) {
        typePayableBtn.className = 'py-2.5 px-3 text-xs font-black rounded-xl transition bg-emerald-600 text-white shadow-md flex items-center justify-center gap-1.5';
        typePayableBtn.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse"></span> Return';
      }
      if (typeReceivableBtn) {
        typeReceivableBtn.className = 'py-2.5 px-3 text-xs font-bold rounded-xl transition text-emerald-900 hover:text-emerald-950 flex items-center justify-center gap-1.5';
        typeReceivableBtn.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Buying';
      }

      if (partyLabel) partyLabel.textContent = 'Customer Name *';
      if (partyInput) partyInput.placeholder = 'e.g. Tariq Khan';
      if (moneySection) moneySection.className = 'bg-white p-3.5 rounded-2xl border-2 border-emerald-300 shadow-sm space-y-2.5 transition-colors';
      if (totalLabel) totalLabel.textContent = 'Total Return Amount (Rs.) *';
      if (paidLabel) paidLabel.textContent = 'Amount Returned Now (Rs.)';
      if (dueLabel) {
        dueLabel.className = 'text-emerald-900 font-bold';
        dueLabel.textContent = 'Pending Return (To Refund):';
      }

      // Input border colors
      formInputs.forEach(input => {
        input.classList.remove('border-rose-200', 'focus:ring-rose-500', 'bg-rose-50/30');
        input.classList.add('border-emerald-200', 'focus:ring-emerald-500');
        if (input.id === 'orderTotalAmount') {
          input.classList.add('bg-emerald-50/30');
        }
      });

      // Label colors
      formLabels.forEach(lbl => {
        lbl.classList.remove('text-rose-950', 'text-slate-700');
        lbl.classList.add('text-emerald-950');
      });

      if (submitBtn) {
        submitBtn.className = 'w-full py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white font-black text-sm rounded-xl shadow-lg hover:opacity-95 active:scale-95 transition mt-2';
        submitBtn.textContent = isEditing ? 'Update Return Entry' : 'Save Return Entry';
      }
    } else {
      // Rose / Red Theme for "Buying"
      if (modalCard) {
        modalCard.className = 'bg-rose-50 text-rose-950 rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border-2 border-rose-400 transition-all duration-200';
      }
      if (modalHeader) {
        modalHeader.className = 'p-4 bg-gradient-to-r from-rose-600 via-rose-600 to-amber-600 text-white flex items-center justify-between transition-colors shadow-sm';
      }
      if (modalTitle) modalTitle.textContent = isEditing ? 'Edit: Buying' : 'Buying (Customer Purchase)';
      if (modalSubtitle) modalSubtitle.textContent = isEditing ? 'Update details for this buying entry' : 'Record shoes bought & payment received';
      if (orderForm) {
        orderForm.className = 'p-4 space-y-3 overflow-y-auto flex-1 bg-rose-50 transition-colors';
      }

      if (typeToggleBar) {
        typeToggleBar.className = 'grid grid-cols-2 gap-2 bg-rose-200/70 p-1.5 rounded-2xl transition-colors';
      }

      if (typeReceivableBtn) {
        typeReceivableBtn.className = 'py-2.5 px-3 text-xs font-black rounded-xl transition bg-rose-600 text-white shadow-md flex items-center justify-center gap-1.5';
        typeReceivableBtn.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse"></span> Buying';
      }
      if (typePayableBtn) {
        typePayableBtn.className = 'py-2.5 px-3 text-xs font-bold rounded-xl transition text-rose-900 hover:text-rose-950 flex items-center justify-center gap-1.5';
        typePayableBtn.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Return';
      }

      if (partyLabel) partyLabel.textContent = 'Customer Name *';
      if (partyInput) partyInput.placeholder = 'e.g. Tariq Khan';
      if (moneySection) moneySection.className = 'bg-white p-3.5 rounded-2xl border-2 border-rose-300 shadow-sm space-y-2.5 transition-colors';
      if (totalLabel) totalLabel.textContent = 'Total Bill Amount (Rs.) *';
      if (paidLabel) paidLabel.textContent = 'Amount Paid Now (Rs.)';
      if (dueLabel) {
        dueLabel.className = 'text-rose-900 font-bold';
        dueLabel.textContent = 'Remaining Balance (Customer Due):';
      }

      // Input border colors
      formInputs.forEach(input => {
        input.classList.remove('border-emerald-200', 'focus:ring-emerald-500', 'bg-emerald-50/30');
        input.classList.add('border-rose-200', 'focus:ring-rose-500');
        if (input.id === 'orderTotalAmount') {
          input.classList.add('bg-rose-50/30');
        }
      });

      // Label colors
      formLabels.forEach(lbl => {
        lbl.classList.remove('text-emerald-950', 'text-slate-700');
        lbl.classList.add('text-rose-950');
      });

      if (submitBtn) {
        submitBtn.className = 'w-full py-3.5 bg-gradient-to-r from-rose-600 to-rose-700 text-white font-black text-sm rounded-xl shadow-lg hover:opacity-95 active:scale-95 transition mt-2';
        submitBtn.textContent = isEditing ? 'Update Buying Entry' : 'Save Buying Entry';
      }
    }

    updateDueCalc();
  };

  if (typeReceivableBtn) typeReceivableBtn.addEventListener('click', () => window.setOrderType('receivable'));
  if (typePayableBtn) typePayableBtn.addEventListener('click', () => window.setOrderType('payable'));

  // Order Form Dynamic Due Calculation
  const totalInput = document.getElementById('orderTotalAmount');
  const paidInput = document.getElementById('orderPaidAmount');
  const dueDisplay = document.getElementById('orderDueDisplay');

  function updateDueCalc() {
    const curr = settings.currency || 'Rs.';
    const total = parseFloat(totalInput.value) || 0;
    const paid = parseFloat(paidInput.value) || 0;
    const due = Math.max(0, total - paid);
    const extra = Math.max(0, paid - total);
    const currentType = document.getElementById('orderType') ? document.getElementById('orderType').value : 'receivable';

    if (extra > 0) {
      dueDisplay.textContent = `Credit ${curr} ${extra.toLocaleString()}`;
      dueDisplay.className = 'text-base font-bold text-indigo-600';
    } else {
      dueDisplay.textContent = `${curr} ${due.toLocaleString()}`;
      if (currentType === 'payable') {
        dueDisplay.className = (due > 0) ? 'text-base font-bold text-emerald-700' : 'text-base font-bold text-slate-500';
      } else {
        dueDisplay.className = (due > 0) ? 'text-base font-bold text-rose-600' : 'text-base font-bold text-emerald-600';
      }
    }

    // Live customer running balance preview (shows how previous due/credit carries over in the same record)
    const previewBox = document.getElementById('orderAccountPreview');
    const prevEl = document.getElementById('orderPrevBalanceText');
    const newEl = document.getElementById('orderNewBalanceText');
    const custNameVal = (document.getElementById('orderCustName')?.value || '').trim();
    const editIdVal = document.getElementById('editOrderId')?.value || '';

    if (previewBox && prevEl && newEl && custNameVal) {
      const prevAcct = getCustomerAccount(custNameVal, editIdVal || null);
      const prevBal = prevAcct.netBalance;
      const entryDelta = (currentType === 'payable') ? -(total - paid) : (total - paid);
      const newBal = prevBal + entryDelta;

      if (prevBal !== 0 || extra > 0) {
        previewBox.classList.remove('hidden');
        prevEl.textContent = formatAccountBalanceLabel(prevBal, curr);
        newEl.textContent = formatAccountBalanceLabel(newBal, curr);
        newEl.className = newBal > 0 ? 'text-rose-600 font-black' : newBal < 0 ? 'text-emerald-700 font-black' : 'text-emerald-600 font-black';
      } else {
        previewBox.classList.add('hidden');
      }
    } else if (previewBox) {
      previewBox.classList.add('hidden');
    }
  }
  window.updateOrderDuePreview = updateDueCalc;

  totalInput.addEventListener('input', updateDueCalc);
  paidInput.addEventListener('input', updateDueCalc);

  // Live preview of remaining balance inside Collect / Refund modal
  const collectAmountInput = document.getElementById('collectAmount');
  if (collectAmountInput) {
    collectAmountInput.addEventListener('input', () => updateCollectAfterPreview());
  }

  document.getElementById('payAllBtn').addEventListener('click', () => {
    paidInput.value = totalInput.value;
    updateDueCalc();
  });

  document.getElementById('payZeroBtn').addEventListener('click', () => {
    paidInput.value = '0';
    updateDueCalc();
  });

  // Submit Order Form (Create or Update)
  document.getElementById('orderForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const curr = settings.currency || 'Rs.';
    const editId = document.getElementById('editOrderId') ? document.getElementById('editOrderId').value : '';
    const type = document.getElementById('orderType') ? document.getElementById('orderType').value : 'receivable';
    const custName = document.getElementById('orderCustName').value.trim();
    const custPhone = document.getElementById('orderCustPhone').value.trim();
    const total = parseFloat(document.getElementById('orderTotalAmount').value) || 0;
    const paid = parseFloat(document.getElementById('orderPaidAmount').value) || 0;
    const due = Math.max(0, total - paid);
    const date = document.getElementById('orderDate').value || selectedDate;
    const method = document.getElementById('orderPaymentMethod').value;
    const articleSummary = getSelectedArticlesSummary();
    const rawNotesText = document.getElementById('orderNotes').value.trim();
    const notesText = articleSummary ? (rawNotesText ? `[${articleSummary}] ${rawNotesText}` : `[${articleSummary}]`) : rawNotesText;
    const prevBalance = getCustomerAccount(custName, editId || null).netBalance;

    if (editId) {
      const existing = orders.find(o => o.id === editId);
      if (existing) {
        const oldType = existing.type || 'receivable';
        const oldTotal = Number(existing.total) || 0;
        const oldPaid = Number(existing.paid) || 0;
        const changes = [];

        if (oldType !== type) {
          changes.push(`Type: ${oldType === 'payable' ? 'Return' : 'Buying'} → ${type === 'payable' ? 'Return' : 'Buying'}`);
        }
        if (existing.custName !== custName) changes.push(`Name: "${existing.custName}" → "${custName}"`);
        if ((existing.custPhone || '') !== custPhone) changes.push(`Phone: "${existing.custPhone || 'None'}" → "${custPhone || 'None'}"`);
        if (oldTotal !== total) changes.push(`Total: ${curr} ${oldTotal.toLocaleString()} → ${curr} ${total.toLocaleString()}`);
        if (oldPaid !== paid) changes.push(`Paid: ${curr} ${oldPaid.toLocaleString()} → ${curr} ${paid.toLocaleString()}`);
        if (existing.date !== date) changes.push(`Date: ${existing.date} → ${date}`);
        if ((existing.method || 'Cash') !== method) changes.push(`Method: ${existing.method || 'Cash'} → ${method}`);
        if ((existing.notes || '') !== notesText) changes.push('Note updated');

        existing.type = type || 'receivable';
        existing.custName = custName;
        existing.custPhone = custPhone;
        existing.total = total;
        existing.paid = paid;
        existing.due = due;
        existing.date = date;
        existing.method = method;
        existing.notes = notesText;
        if (!existing.payments) existing.payments = [];
        if (paid !== oldPaid) {
          existing.payments.push({
            date: formatDateYMD(new Date()),
            timestamp: new Date().toISOString(),
            amount: paid - oldPaid,
            method,
            note: 'Edited'
          });
        }

        const newBalance = getCustomerAccount(custName).netBalance;
        if (changes.length > 0) {
          if (prevBalance !== 0 && newBalance === 0) {
            addOrderLog(existing, 'cleared', `Edited & Account Settled (${changes.join('; ')})`);
            showSettledAnimation(custName, `Balance cleared!`);
          } else {
            addOrderLog(existing, 'edited', `Edited: ${changes.join('; ')} • ${formatAccountBalanceLabel(newBalance, curr)}`);
          }
        }
      }
    } else {
      const nowIso = new Date().toISOString();
      const newOrder = {
        id: 'ord_' + Date.now(),
        type: type || 'receivable',
        custName,
        custPhone,
        total,
        paid,
        due,
        date,
        method,
        notes: notesText,
        payments: paid > 0 ? [{ date, timestamp: nowIso, amount: paid, method }] : [],
        logs: []
      };
      orders.unshift(newOrder);

      const newBalance = getCustomerAccount(custName).netBalance;
      const isReturn = (newOrder.type === 'payable');
      const paidWord = isReturn ? 'Refunded' : 'Paid';
      const itemPrefix = notesText ? `${notesText} — ` : '';
      const balSuffix = newBalance === 0
        ? 'Account Settled!'
        : newBalance > 0
          ? `Account Due: ${curr} ${newBalance.toLocaleString()}`
          : `Return/Credit Pending: ${curr} ${Math.abs(newBalance).toLocaleString()}`;

      if (newBalance === 0) {
        addOrderLog(newOrder, 'cleared', `${itemPrefix}Total: ${curr} ${total.toLocaleString()}, ${paidWord}: ${curr} ${paid.toLocaleString()} (${method}) — ${balSuffix}`);
        if (prevBalance !== 0) {
          showSettledAnimation(custName, 'Account Settled!');
        }
      } else {
        addOrderLog(newOrder, 'created', `${itemPrefix}Total: ${curr} ${total.toLocaleString()}, ${paidWord}: ${curr} ${paid.toLocaleString()} (${method}) • ${balSuffix}`);
      }
    }

    upsertCustomer(custName, custPhone);
    saveData();
    updateCustomersCountBadge();
    closeNewOrderModal();

    // Select that date on calendar
    selectedDate = date;
    const dateParts = date.split('-');
    viewYear = parseInt(dateParts[0]);
    viewMonth = parseInt(dateParts[1]) - 1;

    renderCalendar();
    renderDaySheet();
    renderKhata();
    renderSummary();

    if (reopenCustomerDetailId) {
      const idToOpen = reopenCustomerDetailId;
      reopenCustomerDetailId = null;
      window.openCustomerDetailModal(idToOpen);
    }
  });

  // Submit Collect / Refund Payment Form (Supports Customer-Level Net Balance & Single Order)
  document.getElementById('collectPayForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const curr = settings.currency || 'Rs.';
    const orderId = document.getElementById('collectOrderId').value;
    const customerKey = document.getElementById('collectCustomerKey') ? document.getElementById('collectCustomerKey').value : '';
    const payAmt = parseFloat(document.getElementById('collectAmount').value) || 0;
    const method = document.getElementById('collectMethod').value;
    const todayStr = formatDateYMD(new Date());

    if (payAmt <= 0) return;

    if (customerKey) {
      const acct = getCustomerAccount(customerKey);
      const netBal = acct.netBalance;
      if (netBal === 0 || acct.custOrders.length === 0) {
        closeCollectModal();
        return;
      }

      const isRefund = (netBal < 0);
      const actualPay = Math.min(payAmt, Math.abs(netBal));
      const nowIso = new Date().toISOString();
      const custDisplayName = acct.custOrders[0].custName;

      // Distribute payment cleanly across the customer's orders so total netBalance shifts by exact actualPay
      let remaining = actualPay;
      let logTargetOrder = null;
      const oldestFirst = [...acct.custOrders].sort((a, b) => new Date(a.date) - new Date(b.date));

      if (!isRefund) {
        // Customer paying shopowner (reduces netBalance)
        const openBuyings = oldestFirst.filter(o => o.type !== 'payable' && (Number(o.total) || 0) > (Number(o.paid) || 0));
        for (const o of openBuyings) {
          if (remaining <= 0) break;
          const room = (Number(o.total) || 0) - (Number(o.paid) || 0);
          const applied = Math.min(remaining, room);
          o.paid = (Number(o.paid) || 0) + applied;
          o.due = Math.max(0, (Number(o.total) || 0) - o.paid);
          if (!o.payments) o.payments = [];
          o.payments.push({ date: todayStr, timestamp: nowIso, amount: applied, method });
          remaining -= applied;
          logTargetOrder = o;
        }
        if (remaining > 0) {
          const fallbackBuying = oldestFirst.filter(o => o.type !== 'payable').pop();
          if (fallbackBuying) {
            fallbackBuying.paid = (Number(fallbackBuying.paid) || 0) + remaining;
            fallbackBuying.due = Math.max(0, (Number(fallbackBuying.total) || 0) - fallbackBuying.paid);
            if (!fallbackBuying.payments) fallbackBuying.payments = [];
            fallbackBuying.payments.push({ date: todayStr, timestamp: nowIso, amount: remaining, method });
            logTargetOrder = fallbackBuying;
            remaining = 0;
          } else {
            const fallbackReturn = oldestFirst[oldestFirst.length - 1];
            fallbackReturn.paid = (Number(fallbackReturn.paid) || 0) - remaining;
            fallbackReturn.due = Math.max(0, (Number(fallbackReturn.total) || 0) - fallbackReturn.paid);
            logTargetOrder = fallbackReturn;
            remaining = 0;
          }
        }
      } else {
        // Shopowner refunding customer (moves negative netBalance toward 0)
        const openReturns = oldestFirst.filter(o => o.type === 'payable' && (Number(o.total) || 0) > (Number(o.paid) || 0));
        for (const o of openReturns) {
          if (remaining <= 0) break;
          const room = (Number(o.total) || 0) - (Number(o.paid) || 0);
          const applied = Math.min(remaining, room);
          o.paid = (Number(o.paid) || 0) + applied;
          o.due = Math.max(0, (Number(o.total) || 0) - o.paid);
          if (!o.payments) o.payments = [];
          o.payments.push({ date: todayStr, timestamp: nowIso, amount: applied, method });
          remaining -= applied;
          logTargetOrder = o;
        }
        if (remaining > 0) {
          const overpaidBuyings = oldestFirst.filter(o => o.type !== 'payable' && (Number(o.paid) || 0) > (Number(o.total) || 0));
          for (const o of overpaidBuyings) {
            if (remaining <= 0) break;
            const excess = (Number(o.paid) || 0) - (Number(o.total) || 0);
            const applied = Math.min(remaining, excess);
            o.paid = (Number(o.paid) || 0) - applied;
            o.due = Math.max(0, (Number(o.total) || 0) - o.paid);
            if (!o.payments) o.payments = [];
            o.payments.push({ date: todayStr, timestamp: nowIso, amount: -applied, method, note: 'Refund' });
            remaining -= applied;
            logTargetOrder = o;
          }
        }
        if (remaining > 0) {
          const fallbackReturn = oldestFirst.filter(o => o.type === 'payable').pop();
          if (fallbackReturn) {
            fallbackReturn.paid = (Number(fallbackReturn.paid) || 0) + remaining;
            fallbackReturn.due = Math.max(0, (Number(fallbackReturn.total) || 0) - fallbackReturn.paid);
            if (!fallbackReturn.payments) fallbackReturn.payments = [];
            fallbackReturn.payments.push({ date: todayStr, timestamp: nowIso, amount: remaining, method });
            logTargetOrder = fallbackReturn;
            remaining = 0;
          } else {
            const fallbackBuying = oldestFirst[oldestFirst.length - 1];
            fallbackBuying.paid = (Number(fallbackBuying.paid) || 0) - remaining;
            fallbackBuying.due = Math.max(0, (Number(fallbackBuying.total) || 0) - fallbackBuying.paid);
            logTargetOrder = fallbackBuying;
            remaining = 0;
          }
        }
      }

      const updatedAcct = getCustomerAccount(customerKey);
      const newNet = updatedAcct.netBalance;
      const verb = isRefund ? 'Refunded' : 'Collected';

      if (logTargetOrder) {
        if (newNet === 0) {
          addOrderLog(logTargetOrder, 'cleared', `${verb} ${curr} ${actualPay.toLocaleString()} (${method}) — Balance Cleared!`);
          showSettledAnimation(custDisplayName, `${verb} ${curr} ${actualPay.toLocaleString()} • All Clear!`);
        } else if (newNet > 0) {
          addOrderLog(logTargetOrder, 'payment', `${verb} ${curr} ${actualPay.toLocaleString()} (${method}) — Remaining Due: ${curr} ${newNet.toLocaleString()}`);
        } else {
          addOrderLog(logTargetOrder, 'payment', `${verb} ${curr} ${actualPay.toLocaleString()} (${method}) — Remaining Return: ${curr} ${Math.abs(newNet).toLocaleString()}`);
        }
      }

      saveData();
      closeCollectModal();
      renderCalendar();
      renderDaySheet();
      renderKhata();
      renderSummary();

      if (reopenCustomerDetailId) {
        const idToOpen = reopenCustomerDetailId;
        reopenCustomerDetailId = null;
        window.openCustomerDetailModal(idToOpen);
      }
      return;
    }

    // Legacy single-order fallback
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const currentDue = Number(order.due) || 0;
    const actualPay = currentDue > 0 ? Math.min(payAmt, currentDue) : payAmt;
    const nowIso = new Date().toISOString();
    order.paid = Math.min(Number(order.total) || 0, (Number(order.paid) || 0) + actualPay);
    order.due = Math.max(0, (Number(order.total) || 0) - order.paid);
    if (!order.payments) order.payments = [];
    order.payments.push({
      date: todayStr,
      timestamp: nowIso,
      amount: actualPay,
      method
    });

    const isPayable = (order.type === 'payable');
    const verb = isPayable ? 'Refunded' : 'Collected';
    const newNet = getCustomerAccount(order.custName).netBalance;
    if (newNet === 0) {
      addOrderLog(order, 'cleared', `${verb} ${curr} ${actualPay.toLocaleString()} (${method}) — Balance Cleared!`);
      showSettledAnimation(order.custName, `${verb} ${curr} ${actualPay.toLocaleString()} • All Clear!`);
    } else {
      addOrderLog(order, 'payment', `${verb} ${curr} ${actualPay.toLocaleString()} (${method}) — ${formatAccountBalanceLabel(newNet, curr)}`);
    }

    saveData();
    closeCollectModal();
    renderCalendar();
    renderDaySheet();
    renderKhata();
    renderSummary();
  });

  // Submit Note Form
  document.getElementById('noteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const category = document.getElementById('noteCategory').value;
    const text = document.getElementById('noteText').value.trim();
    const todayStr = formatDateYMD(new Date());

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
    saveData();
    updateSettingsUI();
    alert('Settings saved successfully!');
  });

  // Backup JSON
  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const backup = {
      version: '2.1',
      exportDate: new Date().toISOString(),
      storeName: settings.storeName,
      orders,
      notes,
      customers,
      articles
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mansoor_diary_backup_${formatDateYMD(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Restore JSON
  document.getElementById('importJsonFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (data.orders) orders = data.orders;
        if (data.notes) notes = data.notes;
        if (data.customers) customers = data.customers;
        if (data.articles) articles = data.articles;
        if (data.storeName) settings.storeName = data.storeName;
        syncCustomersFromOrders();
        saveData();
        updateCustomersCountBadge();
        renderCalendar();
        renderDaySheet();
        renderKhata();
        renderSummary();
        alert('Backup data restored successfully!');
      } catch (err) {
        alert('Invalid backup file. Please select a valid JSON backup.');
      }
    };
    reader.readAsText(file);
  });

  // Export CSV
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    let csv = 'Date,Customer Name,Phone,Total Amount,Paid Amount,Remaining Due,Method,Notes\n';
    orders.forEach(o => {
      const row = [
        `"${o.date || ''}"`,
        `"${(o.custName || '').replace(/"/g, '""')}"`,
        `"${(o.custPhone || '').replace(/"/g, '""')}"`,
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
    a.download = `mansoor_diary_records_${formatDateYMD(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Setup Sub-components
  setupCalculator();
  setupInstallPrompt();
}

function updateSettingsUI() {
  document.getElementById('headerStoreName').textContent = settings.storeName || 'Mansoor Shoes';
  document.getElementById('settingStoreName').value = settings.storeName || 'Mansoor Shoes';
}

// ==========================================
// 6. MODALS & ACTIONS
// ==========================================
function openNewOrderModal(defaultDate, defaultType) {
  document.getElementById('orderForm').reset();
  const editInput = document.getElementById('editOrderId');
  if (editInput) editInput.value = '';
  populateCustomerSelect('');
  populateArticleSelect('');
  clearSelectedArticles();
  document.getElementById('orderDate').value = defaultDate || selectedDate;
  document.getElementById('orderDueDisplay').textContent = 'Rs. 0';
  if (window.setOrderType) window.setOrderType(defaultType || 'receivable');
  document.getElementById('newOrderModal').classList.remove('hidden');
}

window.openEditOrderModal = function (orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  document.getElementById('orderForm').reset();
  const editInput = document.getElementById('editOrderId');
  if (editInput) editInput.value = order.id;

  const matchedCust = customers.find(c => c.name.toLowerCase() === (order.custName || '').trim().toLowerCase());
  populateCustomerSelect(matchedCust ? matchedCust.id : '');
  populateArticleSelect('');
  clearSelectedArticles();

  document.getElementById('orderCustName').value = order.custName || '';
  document.getElementById('orderCustPhone').value = order.custPhone || '';
  document.getElementById('orderTotalAmount').value = order.total ?? 0;
  document.getElementById('orderPaidAmount').value = order.paid ?? 0;
  document.getElementById('orderDate').value = order.date || selectedDate;
  document.getElementById('orderPaymentMethod').value = order.method || 'Cash';
  document.getElementById('orderNotes').value = order.notes || '';

  if (window.setOrderType) window.setOrderType(order.type || 'receivable');
  document.getElementById('newOrderModal').classList.remove('hidden');
};

function closeNewOrderModal() {
  const editInput = document.getElementById('editOrderId');
  if (editInput) editInput.value = '';
  document.getElementById('newOrderModal').classList.add('hidden');
}

let collectTargetPendingAmount = 0;
let collectTargetIsRefund = false;
let reopenCustomerDetailId = null;

function updateCollectAfterPreview() {
  const afterEl = document.getElementById('collectAfterBalance');
  const amtInput = document.getElementById('collectAmount');
  if (!afterEl || !amtInput) return;
  const curr = settings.currency || 'Rs.';
  const entered = parseFloat(amtInput.value) || 0;
  const rem = Math.max(0, collectTargetPendingAmount - Math.min(entered, collectTargetPendingAmount));
  if (entered <= 0) {
    afterEl.textContent = '';
  } else if (rem === 0) {
    afterEl.textContent = '✓ Balance will be completely cleared!';
    afterEl.className = 'text-[11px] font-bold text-emerald-600 mt-1 text-right';
  } else {
    afterEl.textContent = `Remaining in record after payment: ${curr} ${rem.toLocaleString()}`;
    afterEl.className = `text-[11px] font-bold ${collectTargetIsRefund ? 'text-emerald-700' : 'text-rose-600'} mt-1 text-right`;
  }
}

window.openCustomerCollectModal = function (custName) {
  const acct = getCustomerAccount(custName);
  const netBal = acct.netBalance;
  if (netBal === 0) return;

  const curr = settings.currency || 'Rs.';
  const isRefund = (netBal < 0);
  const absBal = Math.abs(netBal);
  collectTargetPendingAmount = absBal;
  collectTargetIsRefund = isRefund;

  document.getElementById('collectOrderId').value = '';
  const custKeyEl = document.getElementById('collectCustomerKey');
  if (custKeyEl) custKeyEl.value = custName;

  document.getElementById('collectCustomerName').textContent = isRefund ? `Refund to: ${custName}` : `Customer: ${custName}`;
  document.getElementById('collectCurrentDue').textContent = `${curr} ${absBal.toLocaleString()}`;
  const amtInput = document.getElementById('collectAmount');
  amtInput.value = absBal;
  amtInput.max = absBal;

  const dueBox = document.getElementById('collectDueBox');
  const dueBoxLabel = document.getElementById('collectDueBoxLabel');
  const dueValEl = document.getElementById('collectCurrentDue');
  if (dueBox) dueBox.className = isRefund ? 'bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-center' : 'bg-rose-50 p-3 rounded-xl border border-rose-100 text-center';
  if (dueBoxLabel) {
    dueBoxLabel.className = isRefund ? 'text-xs text-emerald-700 font-semibold' : 'text-xs text-rose-600 font-semibold';
    dueBoxLabel.textContent = isRefund ? 'Current Pending Return / Credit:' : 'Current Pending Balance:';
  }
  if (dueValEl) dueValEl.className = isRefund ? 'text-xl font-extrabold text-emerald-700 mt-0.5' : 'text-xl font-extrabold text-rose-700 mt-0.5';

  const amtLabel = document.getElementById('collectAmountLabel');
  if (amtLabel) amtLabel.textContent = isRefund ? 'Amount Refunding Now (Rs.)' : 'Amount Receiving Now (Rs.)';

  const titleEl = document.getElementById('collectModalTitle');
  if (titleEl) titleEl.textContent = isRefund ? 'Refund Return Balance' : 'Collect Due Payment';

  const submitBtn = document.getElementById('collectSubmitBtn');
  if (submitBtn) submitBtn.textContent = isRefund ? 'Confirm Refund Sent' : 'Confirm Payment Received';

  updateCollectAfterPreview();
  document.getElementById('collectPayModal').classList.remove('hidden');
};

window.openCollectModal = function (orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  const isPayable = (order.type === 'payable');
  const curr = settings.currency || 'Rs.';
  collectTargetPendingAmount = Number(order.due) || 0;
  collectTargetIsRefund = isPayable;

  document.getElementById('collectOrderId').value = order.id;
  const custKeyEl = document.getElementById('collectCustomerKey');
  if (custKeyEl) custKeyEl.value = '';
  document.getElementById('collectCustomerName').textContent = isPayable ? `Refund to: ${order.custName}` : `Customer: ${order.custName}`;
  document.getElementById('collectCurrentDue').textContent = `${curr} ${Number(order.due).toLocaleString()}`;
  const amtInput = document.getElementById('collectAmount');
  amtInput.value = order.due;
  amtInput.max = order.due;

  const titleEl = document.getElementById('collectModalTitle');
  if (titleEl) titleEl.textContent = isPayable ? 'Refund Return Balance' : 'Collect Due Payment';

  const submitBtn = document.getElementById('collectSubmitBtn');
  if (submitBtn) submitBtn.textContent = isPayable ? 'Confirm Refund Sent' : 'Confirm Payment Received';

  updateCollectAfterPreview();
  document.getElementById('collectPayModal').classList.remove('hidden');
};

function closeCollectModal() {
  const custKeyEl = document.getElementById('collectCustomerKey');
  if (custKeyEl) custKeyEl.value = '';
  document.getElementById('collectPayModal').classList.add('hidden');
}

function openNewNoteModal() {
  document.getElementById('noteForm').reset();
  document.getElementById('noteModal').classList.remove('hidden');
}

function closeNewNoteModal() {
  document.getElementById('noteModal').classList.add('hidden');
}

window.deleteOrder = function (orderId) {
  if (confirm('Delete this transaction entry?')) {
    orders = orders.filter(o => o.id !== orderId);
    saveData();
    renderCalendar();
    renderDaySheet();
    renderKhata();
  }
};

window.deleteNote = function (noteId) {
  if (confirm('Delete this note?')) {
    notes = notes.filter(n => n.id !== noteId);
    saveData();
    renderNotes();
  }
};

// WhatsApp Sharing
window.shareWhatsApp = function (orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order || !order.custPhone) return;

  const store = settings.storeName || 'Mansoor Shoes';
  const isDue = (Number(order.due) || 0) > 0;

  let msg = `*${store} - Bill Receipt*\n`;
  msg += `--------------------------------\n`;
  msg += `👤 *Customer:* ${order.custName}\n`;
  msg += `📅 *Date:* ${order.date}\n`;
  msg += `💵 *Total Bill:* Rs. ${Number(order.total).toLocaleString()}\n`;
  msg += `✅ *Amount Paid:* Rs. ${Number(order.paid).toLocaleString()}\n`;

  if (isDue) {
    msg += `⚠️ *Remaining Balance (Due):* Rs. ${Number(order.due).toLocaleString()}\n`;
    msg += `--------------------------------\n`;
    msg += `Kindly clear the pending balance at your earliest convenience. Thank you!`;
  } else {
    msg += `🎉 *Payment Status:* FULLY PAID\n`;
    msg += `--------------------------------\n`;
    msg += `Thank you for shopping with ${store}!`;
  }

  let cleanPhone = order.custPhone.replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('0')) {
    cleanPhone = '92' + cleanPhone.substring(1);
  }

  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank');
};

// ==========================================
// 7. COUNTER CALCULATOR
// ==========================================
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

// ==========================================
// 8. PWA INSTALL PROMPT
// ==========================================
function setupInstallPrompt() {
  const installBtn = document.getElementById('installAppBtn');
  const guideModal = document.getElementById('installGuideModal');
  const closeGuideBtn = document.getElementById('closeInstallGuideBtn');
  const gotItBtn = document.getElementById('gotItInstallBtn');

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if (isStandalone) {
    if (installBtn) installBtn.classList.add('hidden');
    return;
  }

  if (installBtn) installBtn.classList.remove('hidden');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
  });

  function handleInstallClick() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice.outcome === 'accepted') {
          if (installBtn) installBtn.classList.add('hidden');
        }
        deferredInstallPrompt = null;
      });
    } else {
      if (guideModal) guideModal.classList.remove('hidden');
    }
  }

  if (installBtn) installBtn.addEventListener('click', handleInstallClick);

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

// Helpers
let settledTimer = null;
let fireworksRaf = null;

function launchFireworks() {
  const canvas = document.getElementById('fireworksCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#10b981', '#f59e0b', '#ec4899', '#6366f1', '#22d3ee', '#f43f5e'];
  const particles = [];

  function spawnBurst(cx, cy, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const speed = 2.5 + Math.random() * 5.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: 0.014 + Math.random() * 0.012
      });
    }
  }

  const w = canvas.width;
  const h = canvas.height;
  spawnBurst(w * 0.25, h * 0.3, 28);
  spawnBurst(w * 0.75, h * 0.3, 28);
  setTimeout(() => spawnBurst(w * 0.5, h * 0.22, 34), 350);
  setTimeout(() => spawnBurst(w * 0.3, h * 0.65, 24), 700);
  setTimeout(() => spawnBurst(w * 0.7, h * 0.65, 24), 900);

  if (fireworksRaf) cancelAnimationFrame(fireworksRaf);
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (particles.length > 0) {
      fireworksRaf = requestAnimationFrame(tick);
    } else {
      fireworksRaf = null;
    }
  }
  fireworksRaf = requestAnimationFrame(tick);
}

function showSettledAnimation(partyName, subText) {
  const modal = document.getElementById('settledCelebrationModal');
  if (!modal) return;
  const nameEl = document.getElementById('settledPartyName');
  const subEl = document.getElementById('settledSubText');
  const gifEl = document.getElementById('settledGifImg');
  if (nameEl) nameEl.textContent = partyName || 'Account Settled';
  if (subEl) subEl.textContent = subText || 'Balance cleared!';
  if (gifEl) gifEl.src = `./Gemini_Generated_Gif_p3bzkop3bzkop3bz.gif?t=${Date.now()}`;

  modal.classList.remove('hidden');
  launchFireworks();
  if (settledTimer) clearTimeout(settledTimer);
  settledTimer = setTimeout(() => {
    modal.classList.add('hidden');
  }, 3000);
}

function addOrderLog(order, action, text) {
  if (!order.logs) order.logs = [];
  order.logs.push({
    timestamp: new Date().toISOString(),
    action,
    text
  });
}

function formatLogDateTime(ts) {
  if (!ts) return 'Unknown time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(ts)) {
    const d = new Date(ts + 'T00:00:00');
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

function renderCardLastActivity(order) {
  const logs = order.logs || [];
  if (logs.length === 0) return '';
  const latest = logs[logs.length - 1];
  const formattedTime = formatLogDateTime(latest.timestamp);
  const labelMap = {
    cleared: 'Cleared',
    payment: 'Last Payment',
    edited: 'Last Edited',
    created: 'Recorded'
  };
  const label = labelMap[latest.action] || 'Updated';
  const colorClass = latest.action === 'cleared'
    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
    : 'text-slate-500 bg-slate-50 border-slate-100';

  return `<div class="mt-2 px-2.5 py-1 rounded-lg border text-[10px] font-semibold flex items-center justify-between ${colorClass}">
    <span>${latest.action === 'cleared' ? '✅' : '🕒'} ${label}: ${escapeHtml(formattedTime)}</span>
    <button type="button" onclick="openLogModal('${order.id}')" class="underline font-bold ml-2">View Logs</button>
  </div>`;
}

window.openLogModal = function (orderId) {
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  const curr = settings.currency || 'Rs.';
  const isPayable = (order.type === 'payable');
  const isDue = (Number(order.due) || 0) > 0;

  document.getElementById('logModalSubtitle').textContent = `${order.custName}${order.custPhone ? ' • ' + order.custPhone : ''}`;
  document.getElementById('logModalSummary').innerHTML = `
    <div>
      <span class="text-slate-500">Total:</span> <strong class="text-slate-900">${curr} ${Number(order.total).toLocaleString()}</strong>
      <span class="mx-1.5 text-slate-300">|</span>
      <span class="text-slate-500">Paid:</span> <strong class="text-emerald-600">${curr} ${Number(order.paid).toLocaleString()}</strong>
    </div>
    <span class="font-extrabold px-2 py-0.5 rounded-full ${isDue ? (isPayable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700') : 'bg-emerald-100 text-emerald-700'}">
      ${isDue ? (isPayable ? `You Owe: ${curr} ${Number(order.due).toLocaleString()}` : `Due: ${curr} ${Number(order.due).toLocaleString()}`) : 'Cleared'}
    </span>
  `;

  // Use stored logs, or synthesize fallback from legacy date & payments
  let entries = (order.logs && order.logs.length > 0) ? [...order.logs] : [];
  if (entries.length === 0) {
    entries.push({
      timestamp: order.date,
      action: 'created',
      text: `Entry recorded — Total: ${curr} ${Number(order.total).toLocaleString()} (${order.method || 'Cash'})`
    });
    if (order.payments && order.payments.length > 0) {
      order.payments.forEach(p => {
        entries.push({
          timestamp: p.timestamp || p.date,
          action: 'payment',
          text: `Payment of ${curr} ${Number(p.amount).toLocaleString()} (${p.method || 'Cash'})${p.note ? ' — ' + p.note : ''}`
        });
      });
    }
    if (!isDue) {
      entries.push({
        timestamp: (order.payments && order.payments.length > 0) ? (order.payments[order.payments.length - 1].timestamp || order.payments[order.payments.length - 1].date) : order.date,
        action: 'cleared',
        text: 'Balance Cleared / Settled'
      });
    }
  }

  // Show newest first so latest clear/edit/payment is at the top
  entries.reverse();

  const listEl = document.getElementById('recordLogList');
  listEl.innerHTML = '';

  const badgeStyles = {
    created: { label: 'CREATED', cls: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500' },
    payment: { label: 'PAYMENT', cls: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' },
    edited: { label: 'EDITED', cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
    cleared: { label: 'CLEARED', cls: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' }
  };

  entries.forEach((entry, idx) => {
    const style = badgeStyles[entry.action] || badgeStyles.edited;
    const item = document.createElement('div');
    item.className = 'relative pl-6 pb-3 ' + (idx < entries.length - 1 ? 'border-l-2 border-slate-200 ml-2' : 'ml-2');
    item.innerHTML = `
      <span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full ring-4 ring-white ${style.dot}"></span>
      <div class="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${style.cls}">${style.label}</span>
          <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(formatLogDateTime(entry.timestamp))}</span>
        </div>
        <p class="text-xs text-slate-700 font-medium leading-snug">${escapeHtml(entry.text)}</p>
      </div>
    `;
    listEl.appendChild(item);
  });

  document.getElementById('recordLogModal').classList.remove('hidden');
};

function closeLogModal() {
  document.getElementById('recordLogModal').classList.add('hidden');
}

// ==========================================
// CUSTOMERS DIRECTORY
// ==========================================
let addingCustomerFromOrder = false;

function upsertCustomer(name, phone) {
  const cleanName = (name || '').trim();
  const cleanPhone = (phone || '').trim();
  if (!cleanName) return null;

  let existing = customers.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) {
    if (cleanPhone && !existing.phone) existing.phone = cleanPhone;
    return existing;
  }

  const newCust = {
    id: 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name: cleanName,
    phone: cleanPhone,
    createdAt: new Date().toISOString()
  };
  customers.push(newCust);
  customers.sort((a, b) => a.name.localeCompare(b.name));
  return newCust;
}

function syncCustomersFromOrders() {
  let added = false;
  orders.forEach(o => {
    const cleanName = (o.custName || '').trim();
    if (!cleanName) return;
    const exists = customers.some(c => c.name.toLowerCase() === cleanName.toLowerCase());
    if (!exists) {
      upsertCustomer(cleanName, o.custPhone || '');
      added = true;
    }
  });
  if (added) saveData();
}

function updateCustomersCountBadge() {
  const badge = document.getElementById('customersCountBadge');
  if (badge) badge.textContent = customers.length;
}

function populateCustomerSelect(selectedId) {
  const sel = document.getElementById('orderCustomerSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">-- Select a customer or type new below --</option>';
  customers.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.phone ? `${c.name} (${c.phone})` : c.name;
    if (selectedId && c.id === selectedId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function openCustomersModal() {
  const searchEl = document.getElementById('customerSearchInput');
  if (searchEl) searchEl.value = '';
  renderCustomersList();
  document.getElementById('customersModal').classList.remove('hidden');
}

function closeCustomersModal() {
  document.getElementById('customersModal').classList.add('hidden');
}

function openNewCustomerModal(fromOrder) {
  addingCustomerFromOrder = !!fromOrder;
  document.getElementById('newCustomerForm').reset();
  document.getElementById('newCustomerModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('newCustName')?.focus(), 50);
}

function closeNewCustomerModal() {
  document.getElementById('newCustomerModal').classList.add('hidden');
}

function renderCustomersInto(container, searchVal) {
  if (!container) return;
  const curr = settings.currency || 'Rs.';
  const q = (searchVal || '').toLowerCase().trim();

  const filtered = customers.filter(c => {
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q);
  });

  container.innerHTML = '';
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-slate-400">
        <p class="text-xs font-bold text-slate-600">No customers found</p>
        <p class="text-[11px] mt-1">Tap "+ New Customer" above to add a customer.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(c => {
    const acct = getCustomerAccount(c.name);
    const custOrders = acct.custOrders;
    const netDue = acct.netBalance;

    const row = document.createElement('div');
    row.className = 'p-3 rounded-2xl border border-slate-100 bg-slate-50/70 hover:bg-indigo-50/50 hover:border-indigo-200 flex items-center justify-between gap-2 cursor-pointer transition';
    row.onclick = () => window.openCustomerDetailModal(c.id);
    row.innerHTML = `
      <div class="min-w-0 flex-1">
        <h4 class="font-extrabold text-slate-800 text-sm truncate">${escapeHtml(c.name)}</h4>
        <div class="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
          ${c.phone ? `<span>${escapeHtml(c.phone)}</span><span>•</span>` : ''}
          <span>${custOrders.length} entry(s)</span>
          ${netDue > 0 ? `<span class="text-rose-600 font-bold">• Due: ${curr} ${netDue.toLocaleString()}</span>` : netDue < 0 ? `<span class="text-emerald-600 font-bold">• Return: ${curr} ${Math.abs(netDue).toLocaleString()}</span>` : ''}
        </div>
      </div>
      <span class="text-xs font-bold text-indigo-600 shrink-0">View →</span>
    `;
    container.appendChild(row);
  });
}

function renderDiaryCustomers() {
  const countEl = document.getElementById('diaryCustomersCount');
  if (countEl) countEl.textContent = customers.length;
  const searchVal = document.getElementById('diaryCustomerSearchInput')?.value || '';
  renderCustomersInto(document.getElementById('diaryCustomersList'), searchVal);
}

function renderCustomersList() {
  const searchVal = document.getElementById('customerSearchInput')?.value || '';
  renderCustomersInto(document.getElementById('customersListContainer'), searchVal);
}

let activeDetailCustomerId = null;

window.openCustomerDetailModal = function (customerId) {
  const cust = customers.find(c => c.id === customerId);
  if (!cust) return;
  activeDetailCustomerId = cust.id;

  closeCustomersModal();
  const curr = settings.currency || 'Rs.';
  const acct = getCustomerAccount(cust.name);
  const custOrders = [...acct.custOrders].sort((a, b) => new Date(b.date) - new Date(a.date));

  document.getElementById('custDetailName').textContent = cust.name;
  document.getElementById('custDetailPhone').textContent = cust.phone ? cust.phone : 'No phone number saved';

  const netTotal = acct.netTotal;
  const netPaid = acct.netPaid;
  const netDue = acct.netBalance;

  const totalBoxLabel = netTotal < 0 ? 'Net Return' : 'Net Total';
  const totalBoxVal = Math.abs(netTotal);
  const paidBoxLabel = netPaid < 0 ? 'Net Refunded' : 'Net Paid';
  const paidBoxVal = Math.abs(netPaid);

  document.getElementById('custDetailSummary').innerHTML = `
    <div class="bg-white p-2 rounded-xl border border-slate-100">
      <span class="text-[10px] font-semibold text-slate-500 uppercase block">${totalBoxLabel}</span>
      <div class="font-extrabold text-slate-800 text-xs mt-0.5">${curr} ${totalBoxVal.toLocaleString()}</div>
    </div>
    <div class="bg-emerald-50 p-2 rounded-xl border border-emerald-100">
      <span class="text-[10px] font-semibold text-emerald-700 uppercase block">${paidBoxLabel}</span>
      <div class="font-extrabold text-emerald-700 text-xs mt-0.5">${curr} ${paidBoxVal.toLocaleString()}</div>
    </div>
    <div class="${netDue < 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-100'} p-2 rounded-xl border">
      <span class="text-[10px] font-semibold ${netDue < 0 ? 'text-emerald-700' : 'text-rose-700'} uppercase block">${netDue < 0 ? 'Return / Credit' : 'Pending Due'}</span>
      <div class="font-extrabold ${netDue < 0 ? 'text-emerald-700' : 'text-rose-700'} text-xs mt-0.5">${curr} ${Math.abs(netDue).toLocaleString()}</div>
    </div>
  `;

  const collectBtn = document.getElementById('custDetailCollectBtn');
  if (collectBtn) {
    if (netDue !== 0) {
      const isPayable = (netDue < 0);
      collectBtn.className = `px-3 py-1.5 ${isPayable ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'} text-white font-bold text-xs rounded-xl shadow-sm active:scale-95 transition`;
      collectBtn.textContent = isPayable ? 'Refund Due' : '+ Collect Due';
      collectBtn.onclick = () => {
        reopenCustomerDetailId = cust.id;
        closeCustomerDetailModal();
        window.openCustomerCollectModal(cust.name);
      };
    } else {
      collectBtn.classList.add('hidden');
    }
  }

  document.getElementById('custDetailTxCount').textContent = 'History & Logs';
  const listEl = document.getElementById('custDetailTxList');
  listEl.innerHTML = '';

  // Collect all logs across this customer's records into one unified timeline
  const allLogs = [];
  custOrders.forEach(o => {
    const isPayable = (o.type === 'payable');
    if (o.logs && o.logs.length > 0) {
      o.logs.forEach(l => {
        allLogs.push({
          timestamp: l.timestamp,
          action: l.action,
          text: l.text,
          isPayable
        });
      });
    } else {
      allLogs.push({
        timestamp: o.date,
        action: (Number(o.due) || 0) > 0 ? 'created' : 'cleared',
        text: `Entry recorded — Total: ${curr} ${Number(o.total).toLocaleString()}, Paid: ${curr} ${Number(o.paid).toLocaleString()}`,
        isPayable
      });
    }
  });

  allLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  if (allLogs.length === 0) {
    listEl.innerHTML = `
      <div class="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
        <p class="text-xs font-bold text-slate-600">No history yet</p>
        <p class="text-[11px] mt-0.5">Tap "+ Add Transaction" above to record an entry for ${escapeHtml(cust.name)}.</p>
      </div>
    `;
  } else {
    const badgeStyles = {
      created: { label: 'CREATED', cls: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500' },
      payment: { label: 'PAYMENT', cls: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' },
      edited: { label: 'EDITED', cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
      cleared: { label: 'CLEARED', cls: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' }
    };

    allLogs.forEach((entry, idx) => {
      const style = badgeStyles[entry.action] || badgeStyles.edited;
      const typeBadge = entry.isPayable
        ? '<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Return</span>'
        : '<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Buying</span>';
      const item = document.createElement('div');
      item.className = 'relative pl-6 pb-3 ' + (idx < allLogs.length - 1 ? 'border-l-2 border-slate-200 ml-2' : 'ml-2');
      item.innerHTML = `
        <span class="absolute -left-[7px] top-1 w-3 h-3 rounded-full ring-4 ring-white ${style.dot}"></span>
        <div class="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
          <div class="flex items-center justify-between gap-2 mb-1">
            <div class="flex items-center gap-1.5">
              ${typeBadge}
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${style.cls}">${style.label}</span>
            </div>
            <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(formatLogDateTime(entry.timestamp))}</span>
          </div>
          <p class="text-xs text-slate-700 font-medium leading-snug">${escapeHtml(entry.text)}</p>
        </div>
      `;
      listEl.appendChild(item);
    });
  }

  document.getElementById('customerDetailModal').classList.remove('hidden');
};

window.closeCustomerDetailModal = function () {
  document.getElementById('customerDetailModal').classList.add('hidden');
};

window.selectCustomerForTransaction = function (customerId) {
  const cust = customers.find(c => c.id === customerId);
  if (!cust) return;
  closeCustomersModal();
  openNewOrderModal(selectedDate, 'receivable');
  populateCustomerSelect(cust.id);
  document.getElementById('orderCustName').value = cust.name || '';
  document.getElementById('orderCustPhone').value = cust.phone || '';
  if (window.updateOrderDuePreview) window.updateOrderDuePreview();
};

function upsertArticle(name) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;
  let existing = articles.find(a => a.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) return existing;
  const newArt = {
    id: 'art_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name: cleanName
  };
  articles.push(newArt);
  articles.sort((a, b) => a.name.localeCompare(b.name));
  return newArt;
}

let selectedOrderArticles = [];

function clearSelectedArticles() {
  selectedOrderArticles = [];
  renderSelectedArticlesChips();
}

function addSelectedArticle(name) {
  const existing = selectedOrderArticles.find(item => item.name === name);
  if (existing) {
    existing.qty += 1;
  } else {
    selectedOrderArticles.push({ name, qty: 1 });
  }
  renderSelectedArticlesChips();
}

window.removeSelectedArticle = function (name) {
  selectedOrderArticles = selectedOrderArticles.filter(item => item.name !== name);
  renderSelectedArticlesChips();
};

function renderSelectedArticlesChips() {
  const container = document.getElementById('selectedArticlesChips');
  if (!container) return;
  container.innerHTML = '';
  selectedOrderArticles.forEach(item => {
    const chip = document.createElement('span');
    chip.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold';
    chip.innerHTML = `${escapeHtml(item.name)}${item.qty > 1 ? ` ×${item.qty}` : ''} <button type="button" onclick="removeSelectedArticle('${escapeHtml(item.name).replace(/'/g, "\\'")}')" class="ml-0.5 text-indigo-600 hover:text-rose-600 font-black">&times;</button>`;
    container.appendChild(chip);
  });
}

function getSelectedArticlesSummary() {
  return selectedOrderArticles.map(item => item.qty > 1 ? `${item.name} ×${item.qty}` : item.name).join(', ');
}

function populateArticleSelect(selectedName) {
  const sel = document.getElementById('orderArticleSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">-- Select shoe / article to add --</option>';
  articles.forEach(a => {
    const opt = document.createElement('option');
    opt.value = a.name;
    opt.textContent = a.name;
    if (selectedName && a.name === selectedName) opt.selected = true;
    sel.appendChild(opt);
  });
}

function openNewArticleModal() {
  document.getElementById('newArticleForm').reset();
  document.getElementById('newArticleModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('newArticleName')?.focus(), 50);
}

function closeNewArticleModal() {
  document.getElementById('newArticleModal').classList.add('hidden');
}

function formatDateYMD(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
