const RefreshSession = require("../models/RefreshSession");

const {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} = require("../utils/tokenUtils");

const createSession = async (user) => {
  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  );

  await RefreshSession.create({
    userId: user._id,
    organizationId: user.organizationId,
    tokenHash: hashToken(refreshToken),
    expiresAt,
  });

  const accessToken = generateAccessToken(user);

  return {
    accessToken,
    refreshToken,
    expiresAt,
  };
};

module.exports = {
  createSession,
};