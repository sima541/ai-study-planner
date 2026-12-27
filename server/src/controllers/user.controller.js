import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import crypto from 'crypto';
import { sendMail } from '../services/mailer.js';
dotenv.config();

const signToken = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET || 'study-planner-jwt-secret-key',
    { expiresIn: '7d' }
  );

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
});

export const register = async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const existingUser = await User.findOne({ $or: [{ username }, { email }] });

    if (existingUser) {
      return res.status(409).json({ message: 'Username or email already exists' });
    }

    // Password yahan hash NAHI karna: User model ka pre('save') hook ye khud karta hai
    const user = new User({ username, email, password });
    await user.save();

    res.status(201).json({
      message: 'User registered successfully',
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const first = Object.values(error.errors)[0];
      return res.status(400).json({ message: first?.message || 'Invalid data' });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Username or email already exists' });
    }
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.status(200).json({
      message: 'Logged in successfully',
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: 'Profile retrieved successfully',
      user,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateProfile = async (req, res) => {
  try {
    // Sirf ye fields badal sakte hain (role ya password yahan se nahi)
    const updates = {};
    if (req.body.username) updates.username = String(req.body.username).trim();
    if (req.body.email) updates.email = String(req.body.email).trim().toLowerCase();

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: 'Profile updated successfully',
      user,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const first = Object.values(error.errors)[0];
      return res.status(400).json({ message: first?.message || 'Invalid data' });
    }
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Step 1: email do, reset link bhejo
export const forgotPassword = async (req, res) => {
  // Email ho ya na ho, jawab ek jaisa dete hain (kisi ko pata na chale ki kaun registered hai)
  const genericReply = {
    message: 'If an account exists for that email, a password reset link has been sent.',
  };

  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json(genericReply);
    }

    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = hashToken(token);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 ghanta
    await user.save({ validateBeforeSave: false });

    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const link = `${baseUrl}/reset-password/${token}`;

    try {
      await sendMail({
        to: user.email,
        subject: 'Reset your Study Planner password',
        text:
          `Hi ${user.username},\n\n` +
          `Use this link to set a new password (valid for 1 hour):\n${link}\n\n` +
          `If you did not ask for this, you can ignore this email.`,
        html:
          `<p>Hi ${user.username},</p>` +
          `<p>Click the link below to set a new password. It is valid for 1 hour.</p>` +
          `<p><a href="${link}">Reset my password</a></p>` +
          `<p>If you did not ask for this, you can ignore this email.</p>`,
      });
    } catch (mailError) {
      console.error('Could not send reset email:', mailError.message);
    }

    return res.status(200).json(genericReply);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Step 2: link se aaya token aur naya password
export const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const user = await User.findOne({
      passwordResetToken: hashToken(req.params.token),
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return res
        .status(400)
        .json({ message: 'This reset link is invalid or has expired. Please request a new one.' });
    }

    // Plain password do: User model ka hook use ek hi baar hash karta hai
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    res.status(200).json({ message: 'Password updated. You can now log in.' });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const first = Object.values(error.errors)[0];
      return res.status(400).json({ message: first?.message || 'Invalid password' });
    }
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};