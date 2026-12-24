// For production-quality uniqueness, we'll use a dedicated counter collection rather than relying on timestamps or counting existing tickets.

const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true
    },

    year: {
      type: Number,
      required: true
    },

    sequence: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

counterSchema.index(
  { organizationId: 1, year: 1 },
  { unique: true }
);

module.exports = mongoose.model('Counter', counterSchema);
