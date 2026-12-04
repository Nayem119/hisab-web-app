/* UI helpers, i18n, view renderers */

const I18N = {
  bn: {
    nav_dashboard: 'হোম', nav_accounts: 'অ্যাকাউন্ট', nav_transactions: 'লেনদেন',
    nav_customers: 'ব্যক্তি', nav_more: 'আরও',
    total_assets: 'মোট সম্পদ', cash: 'নগদ', bank: 'ব্যাংক', mobile: 'মোবাইল ব্যাংকিং',
    this_month_income: 'এই মাসের আয়', this_month_expense: 'এই মাসের ব্যয়',
    loan_due: 'মোট পাওনা', loan_given: 'মোট ধার দেওয়া',
    recent_txns: 'সাম্প্রতিক লেনদেন', no_txn: 'কোনো লেনদেন নেই',
    add_income: 'আয় যোগ করুন', add_expense: 'ব্যয় যোগ করুন',
    add_transfer: 'ট্রান্সফার', add_customer: 'ব্যক্তি যোগ করুন',
    amount: 'পরিমাণ', account: 'অ্যাকাউন্ট', category: 'ক্যাটাগরি',
    date: 'তারিখ', note: 'নোট (ঐচ্ছিক)', save: 'সংরক্ষণ', cancel: 'বাতিল',
    delete: 'মুছুন', name: 'নাম', phone: 'মোবাইল', address: 'ঠিকানা',
    no_accounts: 'কোনো অ্যাকাউন্ট নেই', no_customers: 'কোনো ব্যক্তি নেই',
    txn_type: 'ধরন', income: 'আয়', expense: 'ব্যয়', transfer: 'ট্রান্সফার',
    balance: 'ব্যালেন্স', opening: 'প্রারম্ভিক', new_account: 'নতুন অ্যাকাউন্ট',
    account_name: 'অ্যাকাউন্টের নাম', account_type: 'ধরন',
    from: 'থেকে', to: 'প্রতি', add_account: 'অ্যাকাউন্ট যোগ',
    language: 'ভাষা', theme: 'থিম', light: 'লাইট', dark: 'ডার্ক',
    backup: 'ব্যাকআপ', restore: 'রিস্টোর', reset: 'সব ডেটা মুছুন',
    export_json: 'JSON ডাউনলোড', import_json: 'JSON আপলোড',
    confirm_delete: 'নিশ্চিতভাবে মুছবেন?', saved: 'সংরক্ষিত হয়েছে',
    loan_summary: 'ধার সারসংক্ষেপ', given: 'দেওয়া', returned: 'ফেরত', due: 'বাকি',
    no_interest: 'সুদবিহীন হিসাব'
  },
  en: {
    nav_dashboard: 'Home', nav_accounts: 'Accounts', nav_transactions: 'Transactions',
    nav_customers: 'People', nav_more: 'More',
    total_assets: 'Total Assets', cash: 'Cash', bank: 'Bank', mobile: 'Mobile Banking',
    this_month_income: "This Month's Income", this_month_expense: "This Month's Expense",
    loan_due: 'Total Due', loan_given: 'Total Lent',
    recent_txns: 'Recent Transactions', no_txn: 'No transactions',
    add_income: 'Add Income', add_expense: 'Add Expense',
    add_transfer: 'Transfer', add_customer: 'Add Person',
    amount: 'Amount', account: 'Account', category: 'Category',
    date: 'Date', note: 'Note (optional)', save: 'Save', cancel: 'Cancel',
    delete: 'Delete', name: 'Name', phone: 'Phone', address: 'Address',
    no_accounts: 'No accounts', no_customers: 'No people',
    txn_type: 'Type', income: 'Income', expense: 'Expense', transfer: 'Transfer',
    balance: 'Balance', opening: 'Opening', new_account: 'New Account',
    account_name: 'Account name', account_type: 'Type',
    from: 'From', to: 'To', add_account: 'Add Account',
    language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark',
    backup: 'Backup', restore: 'Restore', reset: 'Reset All Data',
    export_json: 'Download JSON', import_json: 'Upload JSON',
    confirm_delete: 'Delete permanently?', saved: 'Saved',
    loan_summary: 'Loan Summary', given: 'Given', returned: 'Returned', due: 'Due',
    no_interest: 'Interest-free'
  }
};

const T = (key) => {
  const lang = DB.get().settings.lang || 'bn';
  return I18N[lang][key] || key;
};

const fmt = (n) => {
  const num = Number(n) || 0;
  return '৳' + num.toLocaleString('en-BD', { maximumFractionDigits: 2 });
};

const accName = (a) => {
  const lang = DB.get().settings.lang || 'bn';
  return lang === 'bn' ? a.name_bn : a.name_en;
};

const catName = (c) => {
  const lang = DB.get().settings.lang || 'bn';
  return lang === 'bn' ? c.name_bn : c.name_en;
};

/* ---- Modal / Toast ---- */
function openModal(title, bodyHTML, onMount) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHTML;
  document.getElementById('modal').classList.remove('hidden');
  if (onMount) onMount(document.getElementById('modalBody'));
}
function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2000);
}

/* ---- Views ---- */
const Views = {
  dashboard() {
    const d = DB.dashboard();
    const recent = DB.listTransactions({}).slice(0, 6);
    const cash = d.accounts.filter(a => a.type === 'cash').reduce((s, a) => s + a.balance, 0);
    const bank = d.accounts.filter(a => a.type === 'bank').reduce((s, a) => s + a.balance, 0);

    return `
      <div class="card">
        <div class="card-title">${T('total_assets')}</div>
        <div class="card-value">${fmt(d.totalAssets)}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${T('no_interest')}</div>
      </div>

      <div class="stat-grid">
        <div class="stat-card"><div class="label">${T('cash')}</div><div class="value">${fmt(cash)}</div></div>
        <div class="stat-card"><div class="label">${T('bank')}</div><div class="value">${fmt(bank)}</div></div>
        <div class="stat-card"><div class="label">${T('this_month_income')}</div><div class="value income">${fmt(d.monthIncome)}</div></div>
        <div class="stat-card"><div class="label">${T('this_month_expense')}</div><div class="value expense">${fmt(d.monthExpense)}</div></div>
      </div>

      <div class="stat-grid">
        <div class="stat-card"><div class="label">${T('loan_given')}</div><div class="value">${fmt(d.totalLoanGiven)}</div></div>
        <div class="stat-card"><div class="label">${T('loan_due')}</div><div class="value" style="color:var(--warning)">${fmt(d.totalLoanDue)}</div></div>
      </div>

      <div class="section-title">${T('recent_txns')}<a data-nav="transactions">${T('nav_transactions')} →</a></div>
      <div class="list">
        ${recent.length ? recent.map(txnItemHTML).join('') : `<div class="empty">${T('no_txn')}</div>`}
      </div>
    `;
  },

  accounts() {
    const list = DB.accounts();
    return `
      <div class="section-title">${T('nav_accounts')}<a id="addAccBtn">＋ ${T('add_account')}</a></div>
      <div class="list">
        ${list.length ? list.map(a => `
          <div class="list-item">
            <div class="item-left">
              <div class="avatar">${a.type === 'cash' ? '💵' : a.type === 'bank' ? '🏦' : '📱'}</div>
              <div>
                <div class="title">${accName(a)}</div>
                <div class="subtitle">${a.type}</div>
              </div>
            </div>
            <div style="text-align:right">
              <div class="amount">${fmt(DB.accountBalance(a.id))}</div>
              <button class="icon-btn" data-del-acc="${a.id}" style="margin-top:4px;width:26px;height:26px;font-size:11px;">✕</button>
            </div>
          </div>
        `).join('') : `<div class="empty">${T('no_accounts')}</div>`}
      </div>
    `;
  },

  transactions() {
    const txns = DB.listTransactions({});
    return `
      <div class="section-title">${T('nav_transactions')}</div>
      <div class="list">
        ${txns.length ? txns.map(txnItemHTML).join('') : `<div class="empty">${T('no_txn')}</div>`}
      </div>
    `;
  },

  customers() {
    const list = DB.get().customers;
    return `
      <div class="section-title">${T('nav_customers')}<a id="addCusBtn">＋ ${T('add_customer')}</a></div>
      <div class="list">
        ${list.length ? list.map(c => {
          const sm = DB.customerLoanSummary(c.id);
          return `
            <div class="list-item">
              <div class="item-left">
                <div class="avatar">👤</div>
                <div>
                  <div class="title">${c.name}</div>
                  <div class="subtitle">${c.phone || '—'}</div>
                </div>
              </div>
              <div style="text-align:right">
                <div class="amount ${sm.due > 0 ? 'expense' : ''}">${fmt(sm.due)}</div>
                <div class="subtitle">${T('due')}</div>
              </div>
            </div>
          `;
        }).join('') : `<div class="empty">${T('no_customers')}</div>`}
      </div>
    `;
  },

  more() {
    const s = DB.get().settings;
    return `
      <div class="card">
        <div class="section-title">${T('language')}</div>
        <div class="segmented">
          <button data-set-lang="bn" class="${s.lang === 'bn' ? 'active' : ''}">বাংলা</button>
          <button data-set-lang="en" class="${s.lang === 'en' ? 'active' : ''}">English</button>
        </div>
        <div class="section-title">${T('theme')}</div>
        <div class="segmented">
          <button data-set-theme="light" class="${s.theme === 'light' ? 'active' : ''}">${T('light')}</button>
          <button data-set-theme="dark" class="${s.theme === 'dark' ? 'active' : ''}">${T('dark')}</button>
        </div>
      </div>

      <div class="card">
        <div class="section-title">${T('backup')}</div>
        <button class="btn btn-primary btn-block" id="exportBtn" style="margin-bottom:8px">${T('export_json')}</button>
        <button class="btn btn-block" id="importBtn" style="margin-bottom:8px">${T('import_json')}</button>
        <input type="file" id="importFile" accept=".json" style="display:none" />
      </div>

      <div class="card">
        <div class="section-title" style="color:var(--danger)">Danger</div>
        <button class="btn btn-danger btn-block" id="resetBtn">${T('reset')}</button>
      </div>

      <div class="card" style="text-align:center;color:var(--text-muted);font-size:12px;">
        HISAB v1.0 · by PolliLabs<br/>${T('no_interest')} · Offline
      </div>
    `;
  }
};

function txnItemHTML(t) {
  const acc = DB.get().accounts.find(a => a.id === t.accountId);
  const cat = DB.get().categories.find(c => c.id === t.categoryId);
  const isIncome = t.type === 'income';
  return `
    <div class="list-item">
      <div class="item-left">
        <div class="avatar">${cat ? cat.icon : (isIncome ? '➕' : '➖')}</div>
        <div>
          <div class="title">${cat ? catName(cat) : (isIncome ? T('income') : T('expense'))}</div>
          <div class="subtitle">${acc ? accName(acc) : '—'} · ${t.date}${t.note ? ' · ' + t.note : ''}</div>
        </div>
      </div>
      <div class="amount ${isIncome ? 'income' : 'expense'}">
        ${isIncome ? '+' : '−'}${fmt(t.amount)}
      </div>
    </div>
  `;
}