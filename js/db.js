/* HISAB by PolliLabs — LocalStorage Database Layer
   Personal-only ledger. NO interest anywhere. */

const DB_KEY = 'hisab_pollilabs_v1';

const defaultDB = {
  meta: { version: '1.0.0', created: Date.now() },
  settings: { lang: 'bn', theme: 'light', currency: '৳' },
  accounts: [
    { id: 'acc_cash',   name_bn: 'নগদ',        name_en: 'Cash',           type: 'cash',   opening: 0, createdAt: Date.now() },
    { id: 'acc_bank',   name_bn: 'ব্যাংক',      name_en: 'Bank',           type: 'bank',   opening: 0, createdAt: Date.now() },
    { id: 'acc_mobile', name_bn: 'মোবাইল ব্যাংকিং', name_en: 'Mobile Banking', type: 'mobile', opening: 0, createdAt: Date.now() }
  ],
  categories: [
    { id: 'cat_food',    name_bn: 'খাবার',       name_en: 'Food',      type: 'expense', icon: '🍚' },
    { id: 'cat_trans',   name_bn: 'যাতায়াত',     name_en: 'Transport', type: 'expense', icon: '🚌' },
    { id: 'cat_bill',    name_bn: 'বিল',         name_en: 'Bills',     type: 'expense', icon: '💡' },
    { id: 'cat_health',  name_bn: 'স্বাস্থ্য',    name_en: 'Health',    type: 'expense', icon: '💊' },
    { id: 'cat_edu',     name_bn: 'শিক্ষা',      name_en: 'Education', type: 'expense', icon: '📚' },
    { id: 'cat_other_e', name_bn: 'অন্যান্য',    name_en: 'Other',     type: 'expense', icon: '📦' },
    { id: 'cat_salary',  name_bn: 'বেতন',        name_en: 'Salary',    type: 'income',  icon: '💼' },
    { id: 'cat_gift',    name_bn: 'উপহার',       name_en: 'Gift',      type: 'income',  icon: '🎁' },
    { id: 'cat_other_i', name_bn: 'অন্যান্য',    name_en: 'Other',     type: 'income',  icon: '➕' }
  ],
  customers: [],
  transactions: [],   // { id, type: income|expense|transfer|loan|repayment, accountId, categoryId, amount, date, note }
  loans: [],
  repayments: [],
  deposits: [],
  transfers: []
};

const DB = {
  _cache: null,

  load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        this._cache = structuredClone(defaultDB);
        this.save();
        return this._cache;
      }
      this._cache = JSON.parse(raw);
      // Ensure all keys exist (migration-friendly)
      for (const k of Object.keys(defaultDB)) {
        if (this._cache[k] === undefined) this._cache[k] = structuredClone(defaultDB[k]);
      }
      return this._cache;
    } catch (e) {
      console.error('DB load failed, resetting', e);
      this._cache = structuredClone(defaultDB);
      this.save();
      return this._cache;
    }
  },

  save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this._cache));
    } catch (e) {
      console.error('DB save failed', e);
    }
  },

  get() {
    if (!this._cache) this.load();
    return this._cache;
  },

  uid(prefix = 'id') {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  },

  /* ---------- Accounts ---------- */
  accounts() { return this.get().accounts; },

  accountBalance(accountId) {
    const acc = this.get().accounts.find(a => a.id === accountId);
    if (!acc) return 0;
    let bal = Number(acc.opening) || 0;
    const db = this.get();

    for (const t of db.transactions) {
      if (t.accountId !== accountId) continue;
      if (t.type === 'income') bal += Number(t.amount);
      if (t.type === 'expense') bal -= Number(t.amount);
    }
    // Transfers in/out
    for (const tr of db.transfers) {
      if (tr.fromId === accountId) bal -= Number(tr.amount);
      if (tr.toId === accountId) bal += Number(tr.amount);
    }
    // Loans given (money leaves account)
    for (const l of db.loans) {
      if (l.accountId === accountId) bal -= Number(l.amount);
    }
    // Repayments received (money comes back)
    for (const r of db.repayments) {
      if (r.accountId === accountId) bal += Number(r.amount);
    }
    // Deposits given to someone (money leaves)
    for (const d of db.deposits) {
      if (d.accountId === accountId) bal -= Number(d.amount);
    }
    return bal;
  },

  addAccount({ name_bn, name_en, type, opening }) {
    const db = this.get();
    const acc = {
      id: this.uid('acc'),
      name_bn: name_bn || name_en,
      name_en: name_en || name_bn,
      type: type || 'cash',
      opening: Number(opening) || 0,
      createdAt: Date.now()
    };
    db.accounts.push(acc);
    this.save();
    return acc;
  },

  deleteAccount(id) {
    const db = this.get();
    // prevent delete if transactions exist
    const hasTxn = db.transactions.some(t => t.accountId === id)
      || db.loans.some(l => l.accountId === id)
      || db.repayments.some(r => r.accountId === id)
      || db.deposits.some(d => d.accountId === id)
      || db.transfers.some(t => t.fromId === id || t.toId === id);
    if (hasTxn) throw new Error('এই অ্যাকাউন্টে লেনদেন আছে — মুছা যাবে না');
    db.accounts = db.accounts.filter(a => a.id !== id);
    this.save();
  },

  /* ---------- Categories ---------- */
  categories(type) {
    const all = this.get().categories;
    return type ? all.filter(c => c.type === type) : all;
  },

  /* ---------- Transactions ---------- */
  addTransaction({ type, accountId, categoryId, amount, date, note }) {
    if (type !== 'income' && type !== 'expense') throw new Error('Invalid type');
    const db = this.get();
    const txn = {
      id: this.uid('txn'),
      type, accountId, categoryId: categoryId || null,
      amount: Number(amount), date: date || new Date().toISOString().slice(0, 10),
      note: note || '', createdAt: Date.now()
    };
    if (!txn.amount || txn.amount <= 0) throw new Error('সঠিক পরিমাণ দিন');
    db.transactions.push(txn);
    this.save();
    return txn;
  },

  deleteTransaction(id) {
    const db = this.get();
    db.transactions = db.transactions.filter(t => t.id !== id);
    this.save();
  },

  listTransactions({ type, from, to, accountId } = {}) {
    let arr = [...this.get().transactions];
    if (type) arr = arr.filter(t => t.type === type);
    if (accountId) arr = arr.filter(t => t.accountId === accountId);
    if (from) arr = arr.filter(t => t.date >= from);
    if (to) arr = arr.filter(t => t.date <= to);
    arr.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    return arr;
  },

  /* ---------- Transfers ---------- */
  addTransfer({ fromId, toId, amount, date, note }) {
    if (fromId === toId) throw new Error('একই অ্যাকাউন্টে ট্রান্সফার সম্ভব নয়');
    const db = this.get();
    const tr = {
      id: this.uid('tr'),
      fromId, toId, amount: Number(amount),
      date: date || new Date().toISOString().slice(0, 10),
      note: note || '', createdAt: Date.now()
    };
    if (!tr.amount || tr.amount <= 0) throw new Error('সঠিক পরিমাণ দিন');
    db.transfers.push(tr);
    this.save();
    return tr;
  },

  /* ---------- Customers ---------- */
  addCustomer({ name, phone, address }) {
    if (!name) throw new Error('নাম দিন');
    const db = this.get();
    const c = {
      id: this.uid('cus'), name, phone: phone || '', address: address || '',
      createdAt: Date.now()
    };
    db.customers.push(c);
    this.save();
    return c;
  },

  deleteCustomer(id) {
    const db = this.get();
    const hasLoan = db.loans.some(l => l.customerId === id);
    const hasDep = db.deposits.some(d => d.customerId === id);
    if (hasLoan || hasDep) throw new Error('এই ব্যক্তির লেনদেন আছে — মুছা যাবে না');
    db.customers = db.customers.filter(c => c.id !== id);
    this.save();
  },

  /* ---------- Loans (money OUT to customer) ---------- */
  addLoan({ customerId, accountId, amount, date, note }) {
    const db = this.get();
    const loan = {
      id: this.uid('loan'),
      customerId, accountId, amount: Number(amount),
      date: date || new Date().toISOString().slice(0, 10),
      note: note || '', createdAt: Date.now()
    };
    if (!loan.amount || loan.amount <= 0) throw new Error('সঠিক পরিমাণ দিন');
    db.loans.push(loan);
    this.save();
    return loan;
  },

  customerLoanSummary(customerId) {
    const db = this.get();
    const given = db.loans
      .filter(l => l.customerId === customerId)
      .reduce((s, l) => s + Number(l.amount), 0);
    const returned = db.repayments
      .filter(r => r.customerId === customerId)
      .reduce((s, r) => s + Number(r.amount), 0);
    return { given, returned, due: given - returned }; // NO interest
  },

  /* ---------- Repayments (money IN from customer) ---------- */
  addRepayment({ customerId, accountId, amount, date, note }) {
    const db = this.get();
    const summary = this.customerLoanSummary(customerId);
    const amt = Number(amount);
    if (!amt || amt <= 0) throw new Error('সঠিক পরিমাণ দিন');
    if (amt > summary.due) throw new Error('ফেরতের পরিমাণ পাওনার চেয়ে বেশি হতে পারে না');
    const r = {
      id: this.uid('rep'),
      customerId, accountId, amount: amt,
      date: date || new Date().toISOString().slice(0, 10),
      note: note || '', createdAt: Date.now()
    };
    db.repayments.push(r);
    this.save();
    return r;
  },

  /* ---------- Deposits (money OUT to customer as savings) ---------- */
  addDeposit({ customerId, accountId, amount, date, note }) {
    const db = this.get();
    const d = {
      id: this.uid('dep'),
      customerId, accountId, amount: Number(amount),
      date: date || new Date().toISOString().slice(0, 10),
      note: note || '', createdAt: Date.now()
    };
    if (!d.amount || d.amount <= 0) throw new Error('সঠিক পরিমাণ দিন');
    db.deposits.push(d);
    this.save();
    return d;
  },

  customerDepositSummary(customerId) {
    const db = this.get();
    const deposited = db.deposits
      .filter(d => d.customerId === customerId)
      .reduce((s, d) => s + Number(d.amount), 0);
    // For personal-only app, we treat deposits as amount kept with customer.
    // No interest. "returned" not tracked separately; user can record a repayment-style entry
    // if needed later. For now: only deposited total.
    return { deposited, returned: 0, remaining: deposited };
  },

  /* ---------- Dashboard ---------- */
  dashboard() {
    const accounts = this.accounts().map(a => ({
      ...a, balance: this.accountBalance(a.id)
    }));
    const totalAssets = accounts.reduce((s, a) => s + Number(a.balance), 0);

    const now = new Date();
    const ym = now.toISOString().slice(0, 7);
    const monthTxns = this.get().transactions.filter(t => t.date.startsWith(ym));
    const monthIncome = monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const monthExpense = monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);

    let totalLoanGiven = 0, totalLoanDue = 0;
    for (const c of this.get().customers) {
      const sm = this.customerLoanSummary(c.id);
      totalLoanGiven += sm.given;
      totalLoanDue += sm.due;
    }

    return {
      accounts, totalAssets,
      monthIncome, monthExpense,
      totalLoanGiven, totalLoanDue
    };
  },

  /* ---------- Backup / Restore ---------- */
  exportJSON() { return JSON.stringify(this.get(), null, 2); },

  importJSON(json) {
    const data = JSON.parse(json);
    if (!data.meta || !data.accounts) throw new Error('অবৈধ ব্যাকআপ ফাইল');
    this._cache = data;
    this.save();
  },

  resetAll() {
    this._cache = structuredClone(defaultDB);
    this.save();
  }
};
