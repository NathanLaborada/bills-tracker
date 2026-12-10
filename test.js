// Run: node test.js   (no output = all passed)
import assert from 'node:assert/strict';
import { addMonths, dueDate, parseMoney, monthRows, summary, earlierUnpaid, validateData } from './logic.js';

assert.equal(addMonths('2026-12', 1), '2027-01');
assert.equal(addMonths('2027-01', -1), '2026-12');

const rent = { id: 'r', name: 'Rent', amount: 1500000, dueDay: 31, since: '2026-11' };
const power = { id: 'p', name: 'Electricity', amount: 230000, dueDay: 15, since: '2026-12' };
assert.equal(dueDate(rent, '2027-02'), '2027-02-28');
assert.equal(dueDate(rent, '2028-02'), '2028-02-29');
assert.equal(dueDate(rent, '2026-11'), '2026-11-30');

assert.equal(parseMoney('1,234.5'), 123450);
assert.equal(parseMoney('₱ 0.29'), 29);
assert.equal(parseMoney('12.345'), null);
assert.equal(parseMoney('0'), null);
assert.equal(parseMoney('-5'), null);
assert.equal(parseMoney(''), null);
assert.equal(parseMoney('12,50'), null); // decimal comma: reject rather than save ₱1,250
assert.equal(parseMoney('1,2,3'), null);
assert.equal(parseMoney('12,345,678.9'), 1234567890);
assert.equal(parseMoney('1250'), 125000);

const data = { bills: [rent, power], payments: [{ billId: 'p', month: '2026-12', amount: 245050, paidOn: '2026-12-02' }] };
const rows = monthRows(data, '2026-12');
assert.deepEqual(rows.map((r) => r.bill.id), ['p', 'r']); // sorted by due date
assert.equal(monthRows(data, '2026-11').length, 1); // electricity starts in December
assert.deepEqual(summary(rows, '2026-12-10'), { paid: 245050, left: 1500000, overdue: 0, paidCount: 1, count: 2 });
assert.equal(summary(monthRows({ ...data, payments: [] }, '2026-12'), '2026-12-20').overdue, 1);

assert.deepEqual(earlierUnpaid(data, '2026-12').map((r) => r.month), ['2026-11']); // November rent unpaid
assert.equal(earlierUnpaid(data, '2026-11').length, 0);

const { data: clean, skipped } = validateData({
  bills: [rent, { ...rent }, { id: 'x', name: '', amount: 1, dueDay: 1, since: '2026-12' }, { ...power, dueDay: 32 }],
  payments: [...data.payments, { billId: 'r', month: '2026-11', amount: 1.5, paidOn: '2026-11-30' }, { billId: 'gone', month: '2026-12', amount: 1, paidOn: '2026-12-01' }],
});
assert.deepEqual(clean.bills, [rent]);
assert.equal(clean.payments.length, 0); // power was dropped, so its payment goes too
assert.equal(skipped, 6);
assert.throws(() => validateData([]));
const dates = validateData({ bills: [rent], payments: ['2027-02-29', '2028-02-29', '2026-11-31'].map((paidOn, i) => ({ billId: 'r', month: `2026-0${i + 1}`, amount: 1, paidOn })) });
assert.deepEqual(dates.data.payments.map((p) => p.paidOn), ['2028-02-29']); // impossible dates dropped
