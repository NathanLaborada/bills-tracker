// Pure logic, no DOM: tested by test.js.
// Amounts are integer centavos (₱1.00 = 100). Dates are local 'YYYY-MM-DD', months 'YYYY-MM'.
// Data: { bills: [{ id, name, amount, dueDay, since }], payments: [{ billId, month, amount, paidOn }] }
// A bill is due every month from `since` on; at most one payment per bill per month.

export const KEY = 'bills-tracker-v1';

const pad = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (date) => date.slice(0, 7);

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

/** The bill's due date in month ym. Day 31 falls on the 30th, 28th or 29th in shorter months. */
export function dueDate(bill, ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${ym}-${pad(Math.min(bill.dueDay, last))}`;
}

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const money = (centavos) => peso.format(centavos / 100);

/** "1,234.5" → 123450. Returns null for anything that isn't a positive amount with at most 2 decimals.
 *  Commas count only as thousands separators, so "12,50" (a decimal comma) is rejected, not read as 1,250. */
export function parseMoney(text) {
  const s = String(text).replace(/[\s₱]/g, '');
  if (s.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) return null;
  const t = s.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [whole, frac = ''] = t.split('.');
  const c = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return c > 0 && c <= 1e11 ? c : null;
}

const paymentFor = (data, billId, ym) => data.payments.find((p) => p.billId === billId && p.month === ym);

/** One row per bill that exists in month ym, sorted by due date. */
export function monthRows(data, ym) {
  return data.bills
    .filter((b) => b.since <= ym)
    .map((bill) => ({ bill, month: ym, due: dueDate(bill, ym), payment: paymentFor(data, bill.id, ym) }))
    .sort((a, b) => a.due.localeCompare(b.due) || a.bill.name.localeCompare(b.bill.name));
}

export function summary(rows, today) {
  const s = { paid: 0, left: 0, overdue: 0, paidCount: 0, count: rows.length };
  for (const r of rows) {
    if (r.payment) { s.paid += r.payment.amount; s.paidCount++; }
    else { s.left += r.bill.amount; if (r.due < today) s.overdue++; }
  }
  return s;
}

/** Unpaid bills from months before ym, back to each bill's first month. */
export function earlierUnpaid(data, ym) {
  const out = [];
  for (const bill of data.bills) {
    for (let m = bill.since; m < ym; m = addMonths(m, 1)) {
      if (!paymentFor(data, bill.id, m)) out.push({ bill, month: m, due: dueDate(bill, m), payment: undefined });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

const isCentavos = (n) => Number.isInteger(n) && n > 0 && n <= 1e11;
const isMonth = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const isDate = (s) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s)
  && dueDate({ dueDay: 31 }, s.slice(0, 7)) >= s; // no Feb 30 or Apr 31

/** Keeps every valid record and drops the rest. Throws if it isn't bills data at all. */
export function validateData(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.bills) || !Array.isArray(raw.payments)) {
    throw new Error('This is not a bills backup.');
  }
  const ids = new Set();
  const bills = [];
  for (const b of raw.bills) {
    if (!b || typeof b.id !== 'string' || ids.has(b.id) || typeof b.name !== 'string' || !b.name.trim()) continue;
    if (!isCentavos(b.amount) || !Number.isInteger(b.dueDay) || b.dueDay < 1 || b.dueDay > 31 || !isMonth(b.since)) continue;
    ids.add(b.id);
    bills.push({ id: b.id, name: b.name.trim().slice(0, 40), amount: b.amount, dueDay: b.dueDay, since: b.since });
  }
  const seen = new Set();
  const payments = [];
  for (const p of raw.payments) {
    if (!p || !ids.has(p.billId) || !isMonth(p.month) || !isCentavos(p.amount) || !isDate(p.paidOn)) continue;
    const k = `${p.billId}|${p.month}`;
    if (seen.has(k)) continue;
    seen.add(k);
    payments.push({ billId: p.billId, month: p.month, amount: p.amount, paidOn: p.paidOn });
  }
  return { data: { bills, payments }, skipped: raw.bills.length + raw.payments.length - bills.length - payments.length };
}
