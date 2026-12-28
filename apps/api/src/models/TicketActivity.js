
const mongoose = require('mongoose');

const ticketActivitySchema = new mongoose.Schema(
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

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    action: {
      type: String,
      enum: [
        'created',
        'assigned',
        'status_changed',
        'priority_changed',
        'comment_added',
        'resolved',
        'reopened'
      ],
      required: true
    },

    oldValue: {
      type: String,
      default: null
    },

    newValue: {
      type: String,
      default: null
    },

    description: {
      type: String,
      required: true,
      maxlength: 500
    }
  },
  {
    timestamps: true
  }
);

ticketActivitySchema.index({
  organizationId: 1,
  ticketId: 1,
  createdAt: 1
});

module.exports = mongoose.model(
  'TicketActivity',
  ticketActivitySchema
);
