
const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true
    },

    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true
    },

    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    },

    type: {
      type: String,
      enum: ['public', 'internal'],
      default: 'public'
    }
  },
  {
    timestamps: true
  }
);

commentSchema.index({
  organizationId: 1,
  ticketId: 1,
  createdAt: 1
});

module.exports = mongoose.model('Comment', commentSchema);
