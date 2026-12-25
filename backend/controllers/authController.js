import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { linkPendingInvites } from '../services/linkInvites.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateToken } from '../utils/generateToken.js';
import { isValidEmail, normalizeEmail } from '../utils/validators.js';

const authResponse = (user) => ({
  success: true,
  token: generateToken(user),
  user,
});

export const register = asyncHandler(async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password ?? '');

  if (name.length < 2 || name.length > 60) {
    throw new ApiError(400, 'Name must be between 2 and 60 characters');
  }
  if (!isValidEmail(email)) {
    throw new ApiError(400, 'Please provide a valid email address');
  }
  if (password.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    authProvider: 'local',
  });

  await linkPendingInvites(user);
  res.status(201).json(authResponse(user));
});

export const login = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const user = await User.findOne({ email });
  const matches = user?.passwordHash
    ? await bcrypt.compare(password, user.passwordHash)
    : false;

  if (!user || !matches) {
    throw new ApiError(401, 'Invalid email or password');
  }

  res.json(authResponse(user));
});

export const googleLogin = asyncHandler(async (req, res) => {
  const idToken = req.body?.token || req.body?.credential;

  if (!idToken) {
    throw new ApiError(400, 'Google ID token is required');
  }
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new ApiError(500, 'GOOGLE_CLIENT_ID is not configured on the server');
  }

  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (error) {
    throw new ApiError(401, `Google token verification failed: ${error.message}`);
  }

  const email = normalizeEmail(payload?.email);
  if (!isValidEmail(email) || !payload?.email_verified) {
    throw new ApiError(400, 'A verified Google email is required to sign in');
  }

  // Match by email first so invited friends auto-link, then fall back to googleId.
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.findOne({ googleId: payload.sub });
  }

  if (user) {
    user.googleId = user.googleId || payload.sub;
    user.avatar = payload.picture || user.avatar;
    user.name = user.name || payload.name || email.split('@')[0];
    user.authProvider = user.passwordHash ? 'both' : 'google';
    await user.save();
  } else {
    try {
      user = await User.create({
        name: payload.name || email.split('@')[0],
        email,
        googleId: payload.sub,
        avatar: payload.picture,
        authProvider: 'google',
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ email });
    }
  }

  await linkPendingInvites(user);
  res.json(authResponse(user));
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});
