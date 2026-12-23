
const User = require('../models/User');
const Organization = require('../models/Organization');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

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
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // 6. Generate JWT
    const token = jwt.sign(
      {
        sub: user._id.toString(),
        organizationId: user.organizationId.toString(),
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '15m',
        issuer: 'opsdesk-api',
        audience: 'opsdesk-client'
      }
    );

    // 7. Return successful response
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        tokenType: 'Bearer',
        expiresIn: process.env.JWT_EXPIRES_IN || '15m',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
          organizationName: organization.name
        }
      }
    });

  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};

module.exports = {
  login
};
