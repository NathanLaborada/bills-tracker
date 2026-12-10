import { KEY, todayStr, monthOf, addMonths, dueDate, money, parseMoney, monthRows, summary, earlierUnpaid, validateData } from './logic.js';

const $ = (s) => document.querySelector(s);
const main = $('#main');
const sheet = $('#sheet');
const toasts = $('#toasts');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const toDate = (s) => { const [y, m, d = 1] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (s) => toDate(s).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
const fmtLong = (s) => toDate(s).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
const fmtMonth = (ym) => toDate(ym).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
const plain = (c) => (c % 100 ? (c / 100).toFixed(2) : String(c / 100));

let today = todayStr();
let viewMonth = monthOf(today);
let ctx = {}; // what the open sheet is about
let data = load();

// ---------- storage ----------
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return { bills: [], payments: [] };
  let result;
  try { result = validateData(JSON.parse(raw)); }
  catch { result = { data: { bills: [], payments: [] }, unreadable: true }; }
  if (result.unreadable || result.skipped) {
    // Never delete data we couldn't read: keep the original under its own key, then save the cleaned
    // version so the warning (and the copy) doesn't repeat on every open.
    try {
      localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw);
      localStorage.setItem(KEY, JSON.stringify(result.data));
    } catch { /* storage full: leave everything as it is */ }
    later(result.unreadable ? 'Saved data could not be read. A copy was kept. Import a backup to restore.'
      : `${result.skipped} damaged record(s) skipped. A copy of the original was kept.`);
  }
  return result.data;
}
function later(msg) { setTimeout(() => toast(msg, { error: true })); }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { toast('Could not save. Phone storage may be full.', { error: true }); }
}

/** Every change goes through here, so each one can be undone from the toast. */
function commit(next, msg) {
  const prev = data;
  data = next;
  save();
  render();
  toast(msg, { action: 'Undo', onAction: () => { data = prev; save(); render(); } });
}

// ---------- home ----------
function rowHtml(r) {
  const status = r.payment ? `<span class="mono ok">paid ${fmtDay(r.payment.paidOn)}</span>`
    : r.due < today ? `<span class="mono late">overdue · was due ${fmtDay(r.due)}</span>`
    : r.due === today ? '<span class="mono late">due today</span>'
    : `<span class="mono">due ${fmtDay(r.due)}</span>`;
  return `<li><button class="row${r.payment ? ' paid' : ''}" data-bill="${esc(r.bill.id)}" data-month="${r.month}">
    <span class="row-main"><span class="row-title">${esc(r.bill.name)}</span>${status}</span>
    <span class="row-amount">${money(r.payment ? r.payment.amount : r.bill.amount)}</span></button></li>`;
}

function render() {
  const thisMonth = monthOf(today);
  const rows = monthRows(data, viewMonth);
  const s = summary(rows, today);
  const earlier = viewMonth === thisMonth ? earlierUnpaid(data, viewMonth) : [];
  const overdue = rows.filter((r) => !r.payment && r.due < today).concat(earlier);
  const overdueAmount = overdue.reduce((t, r) => t + r.bill.amount, 0);
  const next = viewMonth >= thisMonth && rows.find((r) => !r.payment && r.due >= today);
  const name = fmtMonth(viewMonth).split(' ')[0].toLowerCase();

  main.innerHTML = `
    <div class="period">
      <button class="round" data-act="prev" aria-label="Previous month">‹</button>
      <button class="period-label mono" data-act="now" aria-label="Go to this month">${fmtMonth(viewMonth)}</button>
      <button class="round" data-act="next" aria-label="Next month">›</button>
    </div>
    <section class="hero${overdue.length ? ' hero-over' : ''}">
      <span class="hero-word" aria-hidden="true">bills</span>
      <span class="mono">${viewMonth < thisMonth ? 'unpaid' : 'left to pay'} in ${name}</span>
      <span class="hero-amount">${money(s.left)}</span>
      <span class="hero-meta">${s.count ? `${s.paidCount} of ${s.count} paid` : 'no bills this month'}${next ? ` · next: ${esc(next.bill.name)}, ${fmtDay(next.due)}` : ''}</span>
    </section>
    <div class="stats">
      <div class="stat"><span class="mono">overdue${overdue.length ? ` · ${overdue.length}` : ''}</span><span class="stat-value">${money(overdueAmount)}</span></div>
      <div class="stat"><span class="mono">paid in ${name}</span><span class="stat-value">${money(s.paid)}</span></div>
    </div>
    ${earlier.length ? `<h2 class="title">from earlier<sup class="mono">${earlier.length}</sup></h2>
      <ul class="list">${earlier.map(rowHtml).join('')}</ul>` : ''}
    <h2 class="title">${name}<sup class="mono">${rows.length}</sup></h2>
    ${rows.length ? `<ul class="list">${rows.map(rowHtml).join('')}</ul>`
      : `<p class="mono empty">${data.bills.length ? 'No bills started yet in this month.' : 'No bills yet. Tap + to add rent, electricity, water, internet…'}</p>`}`;
}

main.addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (row) return billSheet(row.dataset.bill, row.dataset.month);
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'prev') viewMonth = addMonths(viewMonth, -1);
  else if (act === 'next') viewMonth = addMonths(viewMonth, 1);
  else if (act === 'now') viewMonth = monthOf(today);
  else return;
  render();
});

// ---------- sheets ----------
function openSheet(html, context) {
  ctx = context;
  sheet.innerHTML = html;
  if (!sheet.open) sheet.showModal();
}

function billSheet(id, month) {
  const bill = data.bills.find((b) => b.id === id);
  const p = data.payments.find((x) => x.billId === id && x.month === month);
  openSheet(p
    ? `<h2>${esc(bill.name)}</h2>
       <p class="sheet-note">Paid ${money(p.amount)} on ${fmtLong(p.paidOn)} for ${fmtMonth(month)}.</p>
       <div class="sheet-body stack">
         <button class="btn btn-danger" data-act="unpay">Mark as not paid</button>
         <button class="btn btn-ghost" data-act="edit">Edit bill</button>
       </div>`
    : `<h2>${esc(bill.name)}</h2>
       <p class="sheet-note">${fmtMonth(month)} · due ${fmtLong(dueDate(bill, month))}</p>
       <form id="pay-form" novalidate>
         <div class="field"><label for="pay-amount">amount paid</label>
           <input id="pay-amount" class="big" inputmode="decimal" autocomplete="off" required value="${plain(bill.amount)}"></div>
         <div class="field"><label for="pay-date">paid on</label>
           <input id="pay-date" type="date" required value="${today}"></div>
         <div class="actions"><button type="button" class="btn btn-ghost" data-act="edit">Edit bill</button>
           <button class="btn btn-primary">Mark paid</button></div>
       </form>`, { bill, month });
}

function billForm(bill) {
  openSheet(`<h2>${bill ? 'Edit bill' : 'New bill'}</h2>
    <form id="bill-form" novalidate>
      <div class="field"><label for="bill-name">name</label>
        <input id="bill-name" required maxlength="40" autocomplete="off" placeholder="Electricity, rent, water…" value="${bill ? esc(bill.name) : ''}"></div>
      <div class="field-row">
        <div class="field"><label for="bill-amount">usual amount</label>
          <input id="bill-amount" inputmode="decimal" autocomplete="off" required value="${bill ? plain(bill.amount) : ''}"></div>
        <div class="field"><label for="bill-day">due day (1–31)</label>
          <input id="bill-day" type="number" inputmode="numeric" min="1" max="31" required value="${bill ? bill.dueDay : ''}"></div>
      </div>
      <p class="sheet-note">Due every month${bill ? '' : `, starting ${fmtMonth(viewMonth)}`}. For bills that change, like electricity, you can type the real amount when you pay.</p>
      <div class="actions"><button type="button" class="btn btn-ghost" data-act="close">Cancel</button>
        <button class="btn btn-primary">Save</button></div>
      ${bill ? '<button type="button" class="btn btn-danger" data-act="delete">Delete bill</button>' : ''}
    </form>`, { bill });
  if (!bill) $('#bill-name').focus();
}

function backupSheet() {
  openSheet(`<h2>Backup</h2>
    <p class="sheet-note">Your bills are saved only on this phone. Export a backup now and then and keep the file somewhere safe (Files, Drive, email). Importing replaces what's here.</p>
    <div class="sheet-body stack">
      <button class="btn btn-primary" data-act="export">Export backup</button>
      <label class="btn btn-ghost">Import backup<input type="file" id="import-file" hidden></label>
    </div>`, {});
}

/** Marks a field invalid and shows the browser's message. Returns false so callers can `return invalid(...)`. */
function invalid(input, msg) {
  input.setCustomValidity(msg);
  input.reportValidity();
  input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
  return false;
}

sheet.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'pay-form') {
    const amountIn = $('#pay-amount');
    const dateIn = $('#pay-date');
    const amount = parseMoney(amountIn.value);
    if (amount === null) return invalid(amountIn, 'Enter an amount like 1,250.50');
    if (!dateIn.value) return invalid(dateIn, 'Pick the date you paid');
    const { bill, month } = ctx;
    sheet.close();
    commit({ ...data, payments: [...data.payments, { billId: bill.id, month, amount, paidOn: dateIn.value }] }, `${bill.name} marked paid`);
  } else if (e.target.id === 'bill-form') {
    const nameIn = $('#bill-name');
    const amountIn = $('#bill-amount');
    const dayIn = $('#bill-day');
    const name = nameIn.value.trim();
    const amount = parseMoney(amountIn.value);
    const dueDay = Number(dayIn.value);
    if (!name) return invalid(nameIn, 'Give the bill a name');
    if (amount === null) return invalid(amountIn, 'Enter an amount like 1,250.50');
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return invalid(dayIn, 'Enter a day from 1 to 31');
    const old = ctx.bill;
    sheet.close();
    commit({
      ...data,
      bills: old ? data.bills.map((b) => (b.id === old.id ? { ...b, name, amount, dueDay } : b))
        : [...data.bills, { id: newId(), name, amount, dueDay, since: viewMonth }],
    }, old ? 'Bill updated' : `${name} added`);
  }
});

sheet.addEventListener('click', (e) => {
  const r = sheet.getBoundingClientRect();
  const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (e.target === sheet && outside) return sheet.close(); // tap on the backdrop
  const act = e.target.closest('[data-act]')?.dataset.act;
  const { bill, month } = ctx;
  if (act === 'close') sheet.close();
  else if (act === 'edit') billForm(bill);
  else if (act === 'unpay') {
    sheet.close();
    commit({ ...data, payments: data.payments.filter((p) => !(p.billId === bill.id && p.month === month)) }, 'Marked as not paid');
  } else if (act === 'delete') {
    sheet.close();
    commit({ bills: data.bills.filter((b) => b.id !== bill.id), payments: data.payments.filter((p) => p.billId !== bill.id) }, `${bill.name} deleted`);
  } else if (act === 'export') exportBackup();
});

sheet.addEventListener('change', async (e) => {
  if (e.target.id !== 'import-file' || !e.target.files[0]) return;
  const file = e.target.files[0];
  sheet.close();
  try {
    const { data: imported, skipped } = validateData(JSON.parse(await file.text()));
    commit(imported, `Imported ${imported.bills.length} bill(s)${skipped ? `, skipped ${skipped} damaged` : ''}`);
  } catch {
    toast('That file is not a bills backup.', { error: true });
  }
});

async function exportBackup() {
  const name = `bills-backup-${today}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
  sheet.close();
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch { /* share sheet closed */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- toast ----------
let toastTimer;
function toast(text, { error = false, action, onAction } = {}) {
  clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = `toast${error ? ' toast-error' : ''}`;
  el.setAttribute('role', error ? 'alert' : 'status');
  el.append(Object.assign(document.createElement('span'), { textContent: text }));
  if (action) {
    const b = Object.assign(document.createElement('button'), { className: 'toast-action', textContent: action });
    b.onclick = () => { el.remove(); onAction(); };
    el.append(b);
  }
  toasts.replaceChildren(el);
  toastTimer = setTimeout(() => el.remove(), error ? 8000 : 5000);
}

// ---------- start ----------
$('#add').addEventListener('click', () => billForm(null));
$('#open-settings').addEventListener('click', backupSheet);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || todayStr() === today) return;
  if (viewMonth === monthOf(today)) viewMonth = monthOf(todayStr()); // new month: follow it
  today = todayStr();
  render();
});
navigator.storage?.persist?.(); // asks the browser not to clear our data when space is low
if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
