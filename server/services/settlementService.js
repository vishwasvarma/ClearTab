/**
 * Pure settlement math for ClearTab.
 * All money is converted to integer cents/paisa before arithmetic to avoid
 * floating-point drift (e.g. 0.1 + 0.2 !== 0.3). No Express or Mongoose imports.
 */

export const CATEGORIES = ['Food', 'Travel', 'Stay', 'Utilities', 'Other', 'Settlement'];

export const TOLERANCE_CENTS = 1;

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function toCents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100);
}

/**
 * Divide an amount equally among emails.
 * Leftover cents are handed out one at a time to the first participants so
 * the split always sums to the exact amount:
 *   100 / 3 -> [33.34, 33.33, 33.33]
 */
export function splitEqual(amount, emails) {
  if (!Array.isArray(emails) || emails.length === 0) {
    return [];
  }

  const totalCents = toCents(amount);
  const baseCents = Math.floor(totalCents / emails.length);
  const remainderCents = totalCents - baseCents * emails.length;

  return emails.map((email, index) => ({
    email: String(email).trim().toLowerCase(),
    amount: roundMoney((baseCents + (index < remainderCents ? 1 : 0)) / 100),
  }));
}

/**
 * Validate a custom split against the group roster and the expense total.
 * Returns { valid, message?, splits? } so callers can turn failures into 400s.
 */
export function validateCustomSplit(amount, splits, allowedEmails) {
  if (!Array.isArray(splits) || splits.length === 0) {
    return { valid: false, message: 'Custom split must include at least one member' };
  }

  const allowed = new Set(
    (allowedEmails || []).map((email) => String(email).trim().toLowerCase())
  );
  const seen = new Set();
  const normalized = [];
  let sumCents = 0;

  for (const entry of splits) {
    const email = String(entry?.email ?? '').trim().toLowerCase();
    const value = Number(entry?.amount);

    if (!allowed.has(email)) {
      return { valid: false, message: `Split email ${email || '(empty)'} is not a group member` };
    }
    if (seen.has(email)) {
      return { valid: false, message: `Duplicate split for ${email}` };
    }
    if (!Number.isFinite(value) || value <= 0) {
      return { valid: false, message: `Split amount for ${email} must be greater than 0` };
    }

    const cents = toCents(value);
    if (cents <= 0) {
      return { valid: false, message: `Split amount for ${email} must be at least 0.01` };
    }

    seen.add(email);
    sumCents += cents;
    normalized.push({ email, amount: roundMoney(value) });
  }

  const totalCents = toCents(amount);
  if (Math.abs(sumCents - totalCents) > TOLERANCE_CENTS) {
    return {
      valid: false,
      message: `Custom split total (${roundMoney(sumCents / 100)}) must match the expense amount (${roundMoney(totalCents / 100)}) within 0.01`,
    };
  }

  return { valid: true, splits: normalized };
}

/**
 * Net balance per member email: positive = owed by the group, negative = owes.
 * Every expense credits paidByEmail and debits each split participant.
 * Settlement expenses are included so "Settle Up" zeroes out the derived debts.
 */
export function calculateNetBalances(members, expenses) {
  const ledger = new Map();

  for (const member of members || []) {
    const email = String(member.email).trim().toLowerCase();
    ledger.set(email, { email, name: member.name, netCents: 0 });
  }

  const ensureEntry = (email, fallbackName) => {
    const key = String(email).trim().toLowerCase();
    if (!ledger.has(key)) {
      // Keeps the books balanced if an expense references a removed member.
      ledger.set(key, { email: key, name: fallbackName || key, netCents: 0 });
    }
    return ledger.get(key);
  };

  for (const expense of expenses || []) {
    ensureEntry(expense.paidByEmail, expense.paidByEmail).netCents += toCents(expense.amount);

    for (const split of expense.splits || []) {
      ensureEntry(split.email, split.email).netCents -= toCents(split.amount);
    }
  }

  // Drop sub-cent floating dust that can never be settled.
  return Array.from(ledger.values())
    .map(({ email, name, netCents }) => ({
      email,
      name,
      netBalance: roundMoney(netCents / 100),
    }))
    .sort((a, b) => b.netBalance - a.netBalance || a.email.localeCompare(b.email));
}

/**
 * Greedy two-pointer debt simplification: repeatedly match the person who owes
 * the most with the person who is owed the most until everyone is square.
 * Transfers below 0.01 are ignored.
 */
export function simplifyDebts(balances) {
  const creditors = (balances || [])
    .filter((b) => b.netBalance >= 0.01)
    .map((b) => ({ ...b, remainingCents: toCents(b.netBalance) }))
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const debtors = (balances || [])
    .filter((b) => b.netBalance <= -0.01)
    .map((b) => ({ ...b, remainingCents: toCents(-b.netBalance) }))
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < creditors.length && j < debtors.length) {
    const creditor = creditors[i];
    const debtor = debtors[j];
    const amountCents = Math.min(creditor.remainingCents, debtor.remainingCents);

    if (amountCents < TOLERANCE_CENTS) {
      if (creditor.remainingCents < TOLERANCE_CENTS) i += 1;
      else j += 1;
      continue;
    }

    transfers.push({
      fromEmail: debtor.email,
      fromName: debtor.name,
      toEmail: creditor.email,
      toName: creditor.name,
      amount: roundMoney(amountCents / 100),
    });

    creditor.remainingCents -= amountCents;
    debtor.remainingCents -= amountCents;

    if (creditor.remainingCents < TOLERANCE_CENTS) i += 1;
    if (debtor.remainingCents < TOLERANCE_CENTS) j += 1;
  }

  return transfers;
}
