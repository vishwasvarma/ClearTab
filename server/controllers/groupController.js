import Expense from '../models/Expense.js';
import Group from '../models/Group.js';
import User from '../models/User.js';
import { roundMoney } from '../services/settlementService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isValidEmail, normalizeEmail } from '../utils/validators.js';

export const findGroupForMember = async (groupId, email) => {
  const group = await Group.findById(groupId);
  if (!group) {
    throw new ApiError(404, 'Group not found');
  }

  const member = group.members.find((m) => m.email === normalizeEmail(email));
  if (!member) {
    throw new ApiError(403, 'You are not a member of this group');
  }

  return { group, member };
};

export const assertOwner = (group, userId) => {
  if (!group.ownerId.equals(userId)) {
    throw new ApiError(403, 'Only the group owner can perform this action');
  }
};

export const getGroups = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.user.email);
  const groups = await Group.find({ 'members.email': email }).sort({ createdAt: -1 });

  const spendRows = await Expense.aggregate([
    {
      $match: {
        groupId: { $in: groups.map((g) => g._id) },
        isSettlement: { $ne: true },
      },
    },
    { $group: { _id: '$groupId', total: { $sum: '$amount' } } },
  ]);

  const spendByGroup = new Map(spendRows.map((row) => [String(row._id), row.total]));

  const enriched = groups.map((group) => {
    const ownMember = group.members.find((m) => m.email === email);
    return {
      ...group.toObject(),
      memberCount: group.members.length,
      role: ownMember?.role || 'member',
      totalSpend: roundMoney(spendByGroup.get(String(group._id)) || 0),
    };
  });

  res.json({ success: true, count: enriched.length, groups: enriched });
});

export const createGroup = asyncHandler(async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const description = String(req.body?.description ?? '').trim();

  if (name.length < 2 || name.length > 60) {
    throw new ApiError(400, 'Group name must be between 2 and 60 characters');
  }
  if (description.length > 200) {
    throw new ApiError(400, 'Description cannot exceed 200 characters');
  }

  const group = await Group.create({
    name,
    description,
    ownerId: req.user._id,
    members: [
      {
        email: normalizeEmail(req.user.email),
        name: req.user.name,
        userId: req.user._id,
        role: 'owner',
      },
    ],
  });

  res.status(201).json({ success: true, group });
});

export const getGroup = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  res.json({ success: true, group });
});

export const addMember = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  assertOwner(group, req.user._id);

  const email = normalizeEmail(req.body?.email);
  const name = String(req.body?.name ?? '').trim();

  if (!isValidEmail(email)) {
    throw new ApiError(400, 'Please provide a valid member email');
  }
  if (name.length < 1 || name.length > 60) {
    throw new ApiError(400, 'Member name must be between 1 and 60 characters');
  }
  if (group.members.some((m) => m.email === email)) {
    throw new ApiError(409, 'This email is already a member of the group');
  }

  // Link immediately if the invited person already has an account.
  const existingUser = await User.findOne({ email });
  group.members.push({
    email,
    name,
    userId: existingUser?._id || null,
    role: 'member',
  });

  await group.save();
  res.status(201).json({ success: true, group });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  assertOwner(group, req.user._id);

  const email = normalizeEmail(req.params.email);
  const ownerEmail = group.members.find((m) => m.role === 'owner')?.email;

  if (email === ownerEmail) {
    throw new ApiError(403, 'The group owner cannot be removed');
  }

  const index = group.members.findIndex((m) => m.email === email);
  if (index === -1) {
    throw new ApiError(404, 'Member not found in this group');
  }

  group.members.splice(index, 1);
  await group.save();
  res.json({ success: true, group });
});

export const deleteGroup = asyncHandler(async (req, res) => {
  const { group } = await findGroupForMember(req.params.id, req.user.email);
  assertOwner(group, req.user._id);

  await Expense.deleteMany({ groupId: group._id });
  await group.deleteOne();

  res.json({ success: true, message: 'Group and its expenses deleted' });
});
