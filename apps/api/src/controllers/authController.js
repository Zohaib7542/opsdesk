
const User = require('../models/User');
const Organization = require('../models/Organization');
const bcrypt = require('bcryptjs');
const RefreshSession = require("../models/RefreshSession");

const {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} = require("../utils/tokenUtils");
const {
  createSession,
} = require("../services/authSessionService");

const login = async (req, res) => {
  try {
    const { email, password, organizationSlug } = req.body;

    // 1. Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const organization = await Organization.findOne({
  slug: organizationSlug.toLowerCase().trim(),
  status: 'active'
});

if (!organization) {
  return res.status(401).json({
    success: false,
    message: 'Invalid login credentials'
  });
}

    // 2. Find user and explicitly include password
    const user = await User.findOne({
      email: email.toLowerCase().trim()
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (
      user.lockedUntil &&
      user.lockedUntil > new Date()
    ) {
      return res.status(423).json({
        message: "Account temporarily locked. Try again later.",
      });
    }

    // 3. Check whether user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive'
      });
    }


    if (!organization || organization.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Organization is inactive or unavailable'
      });
    }

    // 5. Compare password with hashed password
    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      user.failedLoginAttempts =
        (user.failedLoginAttempts || 0) + 1;

      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(
          Date.now() + 15 * 60 * 1000
        );

        user.failedLoginAttempts = 0;
      }

      await user.save();

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    const session = await createSession(user);

    return res.status(200).json({
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
      },
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    });

  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};
const refreshAccessToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        message: "Refresh token is required",
      });
    }

    const oldHash = hashToken(refreshToken);

    const session = await RefreshSession.findOne({
      tokenHash: oldHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return res.status(401).json({
        message: "Invalid or expired refresh token",
      });
    }

    const user = await User.findOne({
      _id: session.userId,
      organizationId: session.organizationId,
      isActive: true,
    });

    if (!user) {
      return res.status(401).json({
        message: "User is inactive or unavailable",
      });
    }

    // Rotate the refresh token.
    const newRefreshToken = generateRefreshToken();

    const newExpiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    // Atomically revoke the old session.
    const revoked = await RefreshSession.findOneAndUpdate(
      {
        _id: session._id,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
      {
        new: true,
      }
    );

    if (!revoked) {
      return res.status(401).json({
        message: "Refresh token has already been used",
      });
    }

    await RefreshSession.create({
      userId: user._id,
      organizationId: user.organizationId,
      tokenHash: hashToken(newRefreshToken),
      expiresAt: newExpiresAt,
    });

    const accessToken = generateAccessToken(user);

    return res.status(200).json({
      accessToken,
      refreshToken: newRefreshToken,
      expiresAt: newExpiresAt,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Unable to refresh access token",
    });
  }
};
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        message: "Refresh token is required",
      });
    }

    await RefreshSession.updateOne(
      {
        userId: req.user.id,
        organizationId: req.user.organizationId,
        tokenHash: hashToken(refreshToken),
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      message: "Logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Logout failed",
    });
  }
};

module.exports = {
  login,
  refreshAccessToken,
  logout,
};
