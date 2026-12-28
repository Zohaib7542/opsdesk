const { getIO } = require("../config/socket");

const sendNotification = ({
  organizationId,
  userId,
  event,
  data,
}) => {
  const io = getIO();

  const payload = {
    event,
    data,
    createdAt: new Date(),
  };

  // Send to the specific user.
  if (userId) {
    io.to(`user:${userId}`).emit(
      "notification",
      payload
    );
  }

  // Send to all connected members of an organization.
  if (organizationId) {
    io.to(`organization:${organizationId}`).emit(
      "organization_update",
      payload
    );
  }
};

module.exports = sendNotification;