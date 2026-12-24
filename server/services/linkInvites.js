import Group from '../models/Group.js';

/**
 * When a newly registered or Google-authenticated user's lowercase email
 * matches a pending invite, attach their User id so the group immediately
 * appears in their dashboard. No SMTP email server required.
 */
export const linkPendingInvites = async (user) => {
  const result = await Group.updateMany(
    { 'members.email': user.email, 'members.userId': null },
    { $set: { 'members.$.userId': user._id } }
  );
  return result.modifiedCount;
};
