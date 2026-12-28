const Notification = require("../models/Notification");

// Get notification history.
const getNotifications = async (req, res) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 20)
    );

    const query = {
      organizationId: req.user.organizationId,
      recipientId: req.user.id,
    };

    if (req.query.isRead === "true") {
      query.isRead = true;
    }

    if (req.query.isRead === "false") {
      query.isRead = false;
    }

    const [notifications, total, unreadCount] =
      await Promise.all([
        Notification.find(query)
          .populate("ticketId", "ticketNumber title status")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),

        Notification.countDocuments(query),

        Notification.countDocuments({
          organizationId: req.user.organizationId,
          recipientId: req.user.id,
          isRead: false,
        }),
      ]);

    return res.status(200).json({
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      unreadCount,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// Get unread notification count.
const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments({
      organizationId: req.user.organizationId,
      recipientId: req.user.id,
      isRead: false,
    });

    return res.status(200).json({
      unreadCount,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// Mark one notification as read.
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.user.organizationId,
        recipientId: req.user.id,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
      {
        new: true,
      }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      message: "Notification marked as read",
      notification,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

// Mark all notifications as read.
const markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      {
        organizationId: req.user.organizationId,
        recipientId: req.user.id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};