
const Organization = require('../models/Organization');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const registerOrganization = async (req, res) => {
  let organization;

  try {
    const {
      organizationName,
      organizationEmail,
      ownerName,
      ownerEmail,
      password
    } = req.body;

    // 1. Validate required fields
    if (
      !organizationName ||
      !organizationEmail ||
      !ownerName ||
      !ownerEmail ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters'
      });
    }

    // 2. Check whether organization already exists
    const existingOrganization = await Organization.findOne({
      email: organizationEmail.toLowerCase().trim()
    });

    if (existingOrganization) {
      return res.status(409).json({
        success: false,
        message: 'Organization email already registered'
      });
    }

    // 3. Hash owner password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 4. Generate unique organization slug
    const slug =
      organizationName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      crypto.randomBytes(3).toString('hex');

    // 5. Create organization
    organization = await Organization.create({
      name: organizationName,
      slug,
      email: organizationEmail
    });

    // 6. Create first user as owner
    const owner = await User.create({
      organizationId: organization._id,
      name: ownerName,
      email: ownerEmail,
      password: hashedPassword,
      role: 'owner'
    });

    // 7. Send response without password
    return res.status(201).json({
      success: true,
      message: 'Organization registered successfully',
      data: {
        organization: {
          id: organization._id,
          name: organization.name,
          slug: organization.slug,
          email: organization.email
        },
        owner: {
          id: owner._id,
          name: owner.name,
          email: owner.email,
          role: owner.role
        }
      }
    });

  } catch (error) {
    // Remove organization if owner creation fails
    if (organization) {
      await Organization.deleteOne({
        _id: organization._id
      }).catch(() => {});
    }

    console.error('Organization registration error:', error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this unique information already exists'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Organization registration failed'
    });
  }
};

module.exports = {
  registerOrganization
};
