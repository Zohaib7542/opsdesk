
const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true
    },

    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    },

    category: {
      type: String,
      enum: [
        'hardware',
        'software',
        'network',
        'access',
        'other'
      ],
      default: 'other'
    },

    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },

    status: {
      type: String,
      enum: [
        'open',
        'in_progress',
        'resolved',
        'closed'
      ],
      default: 'open'
    },

    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    resolvedAt: {
      type: Date,
      default: null
    },
    firstResponseDueAt: {
      type: Date,
      default: null,
    },

    resolutionDueAt: {
      type: Date,
      default: null,
    },

    firstRespondedAt: {
      type: Date,
      default: null,
    },

    escalatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true
  }
);

// Ticket numbers must be unique within an organization.
ticketSchema.index(
  { organizationId: 1, ticketNumber: 1 },
  { unique: true }
);

// Efficient organization-level ticket filtering.
ticketSchema.index({
  organizationId: 1,
  status: 1,
  createdAt: -1
});

ticketSchema.index({
  organizationId: 1,
  requesterId: 1,
  createdAt: -1
});

ticketSchema.index({
  organizationId: 1,
  assignedTo: 1,
  status: 1
});
ticketSchema.index({
  organizationId: 1,
  resolutionDueAt: 1,
  status: 1,
});

ticketSchema.index({
  organizationId: 1,
  firstResponseDueAt: 1,
  firstRespondedAt: 1,
});

module.exports = mongoose.model('Ticket', ticketSchema);
