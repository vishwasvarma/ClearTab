import assert from 'node:assert/strict';
import {
  calculateNetBalances,
  simplifyDebts,
  splitEqual,
  validateCustomSplit,
} from '../services/settlementService.js';

const members = [
  { email: 'a@example.com', name: 'A' },
  { email: 'b@example.com', name: 'B' },
  { email: 'c@example.com', name: 'C' },
];
const emails = members.map((m) => m.email);

const equal = splitEqual(100, emails);
assert.deepEqual(equal, [
  { email: 'a@example.com', amount: 33.34 },
  { email: 'b@example.com', amount: 33.33 },
  { email: 'c@example.com', amount: 33.33 },
]);
assert.equal(equal.reduce((sum, s) => sum + s.amount, 0), 100);
console.log('PASS: splitEqual(100, 3 members) -> 33.34, 33.33, 33.33 (sum = 100)');

const dinner = {
  amount: 100,
  paidByEmail: 'a@example.com',
  splits: equal,
  isSettlement: false,
};
const balances = calculateNetBalances(members, [dinner]);
assert.deepEqual(balances, [
  { email: 'a@example.com', name: 'A', netBalance: 66.66 },
  { email: 'b@example.com', name: 'B', netBalance: -33.33 },
  { email: 'c@example.com', name: 'C', netBalance: -33.33 },
]);

const debts = simplifyDebts(balances);
assert.equal(debts.length, 2);
assert.equal(debts[0].amount + debts[1].amount, 66.66);
console.log('PASS: net balances and simplified debts reconcile to the payer');

const settledExpenses = [
  dinner,
  {
    amount: 33.33,
    paidByEmail: 'b@example.com',
    splits: [{ email: 'a@example.com', amount: 33.33 }],
    isSettlement: true,
  },
  {
    amount: 33.33,
    paidByEmail: 'c@example.com',
    splits: [{ email: 'a@example.com', amount: 33.33 }],
    isSettlement: true,
  },
];
const settledBalances = calculateNetBalances(members, settledExpenses);
assert.ok(settledBalances.every((b) => b.netBalance === 0));
assert.deepEqual(simplifyDebts(settledBalances), []);
console.log('PASS: already-settled group returns zero balances and no transfers');

const invalidCases = [
  { amount: 100, splits: [{ email: 'a@example.com', amount: 60 }] },
  {
    amount: 100,
    splits: [
      { email: 'a@example.com', amount: 50 },
      { email: 'a@example.com', amount: 50 },
    ],
  },
  { amount: 100, splits: [{ email: 'stranger@example.com', amount: 100 }] },
  {
    amount: 100,
    splits: [
      { email: 'a@example.com', amount: 100 },
      { email: 'b@example.com', amount: 0 },
    ],
  },
];
for (const testCase of invalidCases) {
  assert.equal(validateCustomSplit(testCase.amount, testCase.splits, emails).valid, false);
}
assert.equal(
  validateCustomSplit(100, [
    { email: 'a@example.com', amount: 60 },
    { email: 'b@example.com', amount: 40.005 },
  ], emails).valid,
  true
);
console.log('PASS: invalid custom splits rejected; tolerance within 0.01 accepted');

const complexBalances = [
  { email: 'a@example.com', name: 'A', netBalance: 50 },
  { email: 'b@example.com', name: 'B', netBalance: -50 },
  { email: 'c@example.com', name: 'C', netBalance: 20 },
  { email: 'd@example.com', name: 'D', netBalance: -20 },
];
const complexTransfers = simplifyDebts(complexBalances);
assert.equal(complexTransfers.length, 2);
assert.deepEqual(complexTransfers, [
  { fromEmail: 'b@example.com', fromName: 'B', toEmail: 'a@example.com', toName: 'A', amount: 50 },
  { fromEmail: 'd@example.com', fromName: 'D', toEmail: 'c@example.com', toName: 'C', amount: 20 },
]);
console.log('PASS: greedy two-pointer simplification matches largest debtor/creditor');

console.log('\nAll settlementService checks passed.');
