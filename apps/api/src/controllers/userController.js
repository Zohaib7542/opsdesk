const User = require('../models/User');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');


const createUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role
    } = req.body;

    // Validate required fields
    if (!name || !email || !password || !role) {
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

    const allowedRoles = ['admin', 'agent', 'requester'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid employee role'
      });
    }

    // Admins cannot create other admins.
    if (req.user.role === 'admin' && role !== 'agent' && role !== 'requester') {
      return res.status(403).json({
        success: false,
        message: 'Admins can only create agents and requesters'
      });
    }

    // Check duplicate email within organization
    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
      organizationId: req.user.organizationId
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Employee email already exists'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create employee
    const user = await User.create({
      organizationId: req.user.organizationId,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role
    });

    return res.status(201).json({
      success: true,
      message: 'Employee created successfully',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive
      }
    });

  } catch (error) {
    console.error('Create user error:', error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Employee email already exists'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create employee'
    });
  }
};


const getAllUsers = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const skip = (page - 1) * limit;

    const filter = {
      organizationId: req.user.organizationId
    };

    // Optional search by name or email
    if (req.query.search) {
      const search = req.query.search.trim().slice(0, 100);

      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      User.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: users
    });

  } catch (error) {
    console.error('Get users error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch employees'
    });
  }
};


const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid employee ID'
      });
    }

    const user = await User.findOne({
      _id: id,
      organizationId: req.user.organizationId
    }).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: user
    });

  } catch (error) {
    console.error('Get user error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch employee'
    });
  }
};


const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid employee ID'
      });
    }

    if (
      (name !== undefined && (typeof name !== 'string' || !name.trim())) ||
      (email !== undefined && (typeof email !== 'string' || !email.trim()))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid name or email'
      });
    }

    if (name === undefined && email === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Provide name or email to update'
      });
    }

    const updates = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (email !== undefined) {
      updates.email = email.toLowerCase().trim();
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        organizationId: req.user.organizationId
      },
      {
        $set: updates
      },
      {
        new: true,
        runValidators: true
      }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Employee updated successfully',
      data: user
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Email already exists in this organization'
      });
    }

    console.error('Update user error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update employee'
    });
  }
};


const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid employee ID'
      });
    }

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive must be true or false'
      });
    }

    // Prevent an admin from disabling the organization owner.
    const user = await User.findOne({
      _id: id,
      organizationId: req.user.organizationId
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    if (user.role === 'owner') {
      return res.status(403).json({
        success: false,
        message: 'Owner account cannot be deactivated here'
      });
    }

    if (user._id.toString() === req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You cannot deactivate your own account'
      });
    }

    user.isActive = isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: isActive
        ? 'Employee activated successfully'
        : 'Employee deactivated successfully',
      data: {
        id: user._id,
        name: user.name,
        isActive: user.isActive
      }
    });

  } catch (error) {
    console.error('Update status error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update employee status'
    });
  }
};

module.exports = {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateUserStatus
};