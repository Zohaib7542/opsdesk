const crypto = require("crypto");

const PasswordReset = require("../models/PasswordReset");

const {
  hashToken,
} = require("../utils/tokenUtils");

const createPasswordReset = async (user) => {
  // Invalidate previous unused reset tokens.
  await PasswordReset.deleteMany({
    userId: user._id,
    usedAt: null,
  });

  const token = crypto.randomBytes(32).toString("hex");

  const expiresAt = new Date(
    Date.now() + 15 * 60 * 1000
  );

  await PasswordReset.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  return {
    token,
    expiresAt,
  };
};

module.exports = {
  createPasswordReset,
};