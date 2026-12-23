
const User = require('../models/User');
const Organization = require('../models/Organization');

const authorizeRoles = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      // protect middleware must run first
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      // Get current user permissions from database
      const user = await User.findOne({
        _id: req.user.id,
        organizationId: req.user.organizationId,
        isActive: true
      }).select('role');

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User account not found or inactive'
        });
      }

      // Check organization status
      const organization = await Organization.findOne({
        _id: req.user.organizationId,
        status: 'active'
      });

      if (!organization) {
        return res.status(403).json({
          success: false,
          message: 'Organization is inactive'
        });
      }

      // Check role permissions
      if (!allowedRoles.includes(user.role)) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to perform this action'
        });
      }

      // Use the latest role from MongoDB
      req.user.role = user.role;

      next();

    } catch (error) {
      console.error('Authorization error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Authorization failed'
      });
    }
  };
};

module.exports = authorizeRoles;
