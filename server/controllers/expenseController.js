import Expense from '../models/Expense.js';
import {
  CATEGORIES,
  calculateNetBalances,
  roundMoney,
  simplifyDebts,
  splitEqual,
  validateCustomSplit,
} from '../services/settlementService.js';
import { findGroupForMember } from './groupController.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, normalizeEmail } from '../utils/validators.js';

const buildExpenseData = (body, group) => {
  const title = String(body?.title ?? '').trim();
  const amount = Number(body?.amount);
  const category = body?.category ?? 'Other';
  const paidByEmail = normalizeEmail(body?.paidByEmail);
  const splitType = body?.splitType ?? 'equal';
  const date = body?.date ? new Date(body.date) : new Date();
  const memberEmails = group.members.map((m) => m.email);

  if (title.length < 2 || title.length > 80) {
    throw new ApiError(400, 'Title must be between 2 and 80 characters');
  }
  if (!Number.isFinite(amount) || roundMoney(amount) < 0.01) {
    throw new ApiError(400, 'Amount must be at least 0.01');
  }
  if (!CATEGORIES.includes(category)) {
    throw new ApiError(400, `Category must be one of: ${CATEGORIES.join(', ')}`);
  }
  if (!memberEmails.includes(paidByEmail)) {
    throw new ApiError(400, 'Payer must be a member of this group');
  }
  if (!['equal', 'custom'].includes(splitType)) {
    throw new ApiError(400, 'splitType must be "equal" or "custom"');
  }
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, 'Please provide a valid date');
  }

  let splits;
  if (splitType === 'equal') {
    const participants = Array.isArray(body?.participantEmails)
      ? body.participantEmails.map((value) =>
          normalizeEmail(typeof value === 'string' ? value : value?.email)
        )
      : Array.isArray(body?.splits)
        ? body.splits.map((value) =>
            normalizeEmail(typeof value === 'string' ? value : value?.email)
          )
        : memberEmails;

    if (participants.length === 0) {
      throw new ApiError(400, 'Select at least one member to split with');
    }
    if (participants.some((email) => !memberEmails.includes(email))) {
      throw new ApiError(400, 'All split participants must be group members');
    }
    if (new Set(participants).size !== participants.length) {
      throw new ApiError(400, 'Duplicate split participants are not allowed');
    }
    splits = splitEqual(roundMoney(amount), participants);
  } else {
    const result = validateCustomSplit(amount, body?.splits, memberEmails);
    if (!result.valid) {
      throw new ApiError(400, result.message);
    }
    splits = result.splits;
  }

  return {
    title,
    amount: roundMoney(amount),
    paidByEmail,
    splitType,
    splits,
    category,
    // Settlements are transfers, so they never inflate total spend.
    isSettlement: category === 'Settlement',
    date,
  };
};

const findEditableExpense = async (expenseId, user) => {
  const expense = await Expense.findById(expenseId);
  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }

  const { group } = await findGroupForMember(expense.groupId, user.email);
  const isCreator = expense.createdBy.equals(user._id);
  const isOwner = group.ownerId.equals(user._id);

  if (!isCreator && !isOwner) {
    throw new ApiError(403, 'Only the expense creator or group owner can modify this expense');
  }

  return { expense, group };
};

export const getExpenses = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  const filter = { groupId: group._id };

  const { category, search } = req.query;
  if (category && category !== 'All') {
    if (!CATEGORIES.includes(category)) {
      throw new ApiError(400, `Category must be one of: ${CATEGORIES.join(', ')}`);
    }
    filter.category = category;
  }

  if (search && String(search).trim()) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ title: pattern }, { paidByEmail: pattern }, { category: pattern }];
  }

  const expenses = await Expense.find(filter).sort({ date: -1, createdAt: -1 });
  res.json({ success: true, count: expenses.length, expenses });
});

export const createExpense = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  const data = buildExpenseData(req.body, group);

  const expense = await Expense.create({
    ...data,
    groupId: group._id,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, expense });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const { expense, group } = await findEditableExpense(req.params.expenseId, req.user);
  const data = buildExpenseData(req.body, group);

  Object.assign(expense, data);
  await expense.save();

  res.json({ success: true, expense });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const { expense } = await findEditableExpense(req.params.expenseId, req.user);
  await expense.deleteOne();

  res.json({ success: true, message: 'Expense deleted' });
});

export const getBalances = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  const expenses = await Expense.find({ groupId: group._id });

  const spendExpenses = expenses.filter((expense) => !expense.isSettlement);
  const totalSpend = roundMoney(
    spendExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0)
  );

  const byCategory = new Map();
  for (const expense of spendExpenses) {
    const current = byCategory.get(expense.category) || { amount: 0, count: 0 };
    current.amount += Number(expense.amount);
    current.count += 1;
    byCategory.set(expense.category, current);
  }

  const categoryBreakdown = Array.from(byCategory.entries())
    .map(([category, stats]) => ({
      category,
      amount: roundMoney(stats.amount),
      count: stats.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const balances = calculateNetBalances(group.members, expenses);
  const settlements = simplifyDebts(balances);

  res.json({
    success: true,
    totalSpend,
    balances,
    categoryBreakdown,
    settlements,
  });
});
