/* HISAB by PolliLabs — App entry */

const state = { currentView: 'dashboard' };

function applyTheme() {
  const s = DB.get().settings;
  document.documentElement.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');
  document.getElementById('themeToggle').textContent = s.theme === 'dark' ? '☀️' : '🌙';
  document.getElementById('langToggle').textContent = s.lang === 'bn' ? 'বাং' : 'EN';
  document.documentElement.lang = s.lang;
}

function render() {
  const view = document.getElementById('view');
  view.innerHTML = Views[state.currentView]();
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.nav === state.currentView);
  });
  applyTheme();
  wireViewEvents();
}

function navigate(name) {
  state.currentView = name;
  render();
}

function wireViewEvents() {
  // Nav links inside view (e.g. dashboard "Transactions →")
  document.querySelectorAll('[data-nav]').forEach(el => {
    if (el.classList.contains('nav-btn')) return;
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  // Accounts view
  const addAccBtn = document.getElementById('addAccBtn');
  if (addAccBtn) addAccBtn.onclick = openAddAccountForm;
  document.querySelectorAll('[data-del-acc]').forEach(btn => {
    btn.onclick = () => {
      if (!confirm(T('confirm_delete'))) return;
      try { DB.deleteAccount(btn.dataset.delAcc); render(); }
      catch (e) { toast(e.message); }
    };
  });

  // Customers view
  const addCusBtn = document.getElementById('addCusBtn');
  if (addCusBtn) addCusBtn.onclick = openAddCustomerForm;

  // More view
  document.querySelectorAll('[data-set-lang]').forEach(b => {
    b.onclick = () => { DB.get().settings.lang = b.dataset.setLang; DB.save(); render(); };
  });
  document.querySelectorAll('[data-set-theme]').forEach(b => {
    b.onclick = () => { DB.get().settings.theme = b.dataset.setTheme; DB.save(); render(); };
  });
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) exportBtn.onclick = () => {
    const data = DB.exportJSON();
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hisab-backup-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    toast(T('saved'));
  };
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');
  if (importBtn) importBtn.onclick = () => importFile.click();
  if (importFile) importFile.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm('Import will replace all current data. Continue?')) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try { DB.importJSON(ev.target.result); render(); toast(T('saved')); }
      catch (err) { toast('Invalid file: ' + err.message); }
    };
    reader.readAsText(file);
  };
  const resetBtn = document.getElementById('resetBtn');
  if (resetBtn) resetBtn.onclick = () => {
    if (!confirm('Delete ALL data permanently? This cannot be undone.')) return;
    DB.resetAll(); render(); toast('Reset done');
  };
}

/* ---------- Forms ---------- */
function openAddAccountForm() {
  openModal(T('new_account'), `
    <div class="form-group">
      <label>${T('account_name')}</label>
      <input id="accNameIn" placeholder="যেমন: নগদ" />
    </div>
    <div class="form-group">
      <label>${T('account_type')}</label>
      <select id="accTypeIn">
        <option value="cash">${T('cash')}</option>
        <option value="bank">${T('bank')}</option>
        <option value="mobile">${T('mobile')}</option>
      </select>
    </div>
    <div class="form-group">
      <label>${T('opening')}</label>
      <input id="accOpenIn" type="number" value="0" />
    </div>
    <button class="btn btn-primary btn-block" id="saveAccBtn">${T('save')}</button>
  `, (body) => {
    body.querySelector('#saveAccBtn').onclick = () => {
      const name = body.querySelector('#accNameIn').value.trim();
      const type = body.querySelector('#accTypeIn').value;
      const opening = body.querySelector('#accOpenIn').value;
      if (!name) return toast('নাম দিন');
      DB.addAccount({ name_bn: name, name_en: name, type, opening });
      closeModal(); render(); toast(T('saved'));
    };
  });
}

function openAddCustomerForm() {
  openModal(T('add_customer'), `
    <div class="form-group"><label>${T('name')}</label><input id="cusName" /></div>
    <div class="form-group"><label>${T('phone')}</label><input id="cusPhone" type="tel" /></div>
    <div class="form-group"><label>${T('address')}</label><textarea id="cusAddr" rows="2"></textarea></div>
    <button class="btn btn-primary btn-block" id="saveCusBtn">${T('save')}</button>
  `, (body) => {
    body.querySelector('#saveCusBtn').onclick = () => {
      try {
        DB.addCustomer({
          name: body.querySelector('#cusName').value.trim(),
          phone: body.querySelector('#cusPhone').value.trim(),
          address: body.querySelector('#cusAddr').value.trim()
        });
        closeModal(); render(); toast(T('saved'));
      } catch (e) { toast(e.message); }
    };
  });
}

function openAddTransactionForm(defaultType = 'expense') {
  const accounts = DB.accounts();
  if (!accounts.length) return toast('আগে একটি অ্যাকাউন্ট তৈরি করুন');

  const categories = DB.categories(defaultType);
  openModal(T('add_expense') + ' / ' + T('add_income'), `
    <div class="segmented" id="txnTypeSeg">
      <button data-t="expense" class="${defaultType === 'expense' ? 'active' : ''}">${T('expense')}</button>
      <button data-t="income" class="${defaultType === 'income' ? 'active' : ''}">${T('income')}</button>
    </div>
    <div class="form-group"><label>${T('amount')}</label>
      <input id="txnAmount" type="number" inputmode="decimal" placeholder="0" /></div>
    <div class="form-group"><label>${T('account')}</label>
      <select id="txnAccount">${accounts.map(a => `<option value="${a.id}">${accName(a)}</option>`).join('')}</select></div>
    <div class="form-group"><label>${T('category')}</label>
      <select id="txnCategory">${categories.map(c => `<option value="${c.id}">${c.icon} ${catName(c)}</option>`).join('')}</select></div>
    <div class="form-row">
      <div class="form-group"><label>${T('date')}</label>
        <input id="txnDate" type="date" value="${new Date().toISOString().slice(0,10)}" /></div>
    </div>
    <div class="form-group"><label>${T('note')}</label><input id="txnNote" /></div>
    <button class="btn btn-primary btn-block" id="saveTxnBtn">${T('save')}</button>
  `, (body) => {
    let currentType = defaultType;
    const catSel = body.querySelector('#txnCategory');

    const refreshCategories = () => {
      const cats = DB.categories(currentType);
      catSel.innerHTML = cats.map(c => `<option value="${c.id}">${c.icon} ${catName(c)}</option>`).join('');
    };

    body.querySelectorAll('#txnTypeSeg button').forEach(b => {
      b.onclick = () => {
        body.querySelectorAll('#txnTypeSeg button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        currentType = b.dataset.t;
        refreshCategories();
      };
    });

    body.querySelector('#saveTxnBtn').onclick = () => {
      try {
        DB.addTransaction({
          type: currentType,
          amount: body.querySelector('#txnAmount').value,
          accountId: body.querySelector('#txnAccount').value,
          categoryId: catSel.value,
          date: body.querySelector('#txnDate').value,
          note: body.querySelector('#txnNote').value.trim()
        });
        closeModal(); render(); toast(T('saved'));
      } catch (e) { toast(e.message); }
    };
  });
}

/* ---------- Boot ---------- */
window.addEventListener('DOMContentLoaded', () => {
  DB.load();
  applyTheme();
  render();

  document.querySelectorAll('.nav-btn').forEach(b => {
    b.onclick = () => navigate(b.dataset.nav);
  });

  document.getElementById('themeToggle').onclick = () => {
    const s = DB.get().settings;
    s.theme = s.theme === 'dark' ? 'light' : 'dark';
    DB.save(); applyTheme();
  };
  document.getElementById('langToggle').onclick = () => {
    const s = DB.get().settings;
    s.lang = s.lang === 'bn' ? 'en' : 'bn';
    DB.save(); render();
  };

  document.getElementById('fab').onclick = () => openAddTransactionForm('expense');
  document.getElementById('modalClose').onclick = closeModal;
  document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') closeModal();
  });
});