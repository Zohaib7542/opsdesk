const Notification = require("../models/Notification");
const { getIO } = require("../config/socket");

const createNotification = async ({
  organizationId,
  recipientId,
  ticketId = null,
  type,
  title,
  message,
}) => {
  // Save notification permanently in MongoDB.
  const notification = await Notification.create({
    organizationId,
    recipientId,
    ticketId,
    type,
    title,
    message,
  });

  // Send real-time notification if Socket.IO is available.
  try {
    const io = getIO();

    io.to(`user:${recipientId}`).emit(
      "notification",
      notification
    );
  } catch (error) {
    // Database notification remains saved.
    console.error(
      "Real-time notification could not be sent:",
      error.message
    );
  }

  return notification;
};

module.exports = {
  createNotification,
};