
const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const mongoose = require('mongoose');

const getTicketActivities = async (req, res) => {
  try {
    const { ticketId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(ticketId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID'
      });
    }

    const ticketFilter = {
      _id: ticketId,
      organizationId: req.user.organizationId
    };

    if (req.user.role === 'requester') {
      ticketFilter.requesterId = req.user.id;
    } else if (req.user.role === 'agent') {
      ticketFilter.assignedTo = req.user.id;
    }

    const ticket = await Ticket.findOne(ticketFilter);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    const activities = await TicketActivity.find({
      ticketId: ticket._id,
      organizationId: req.user.organizationId
    })
      .populate('performedBy', 'name email role')
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      total: activities.length,
      data: activities
    });

  } catch (error) {
    console.error('Activity error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch ticket activities'
    });
  }
};

module.exports = {
  getTicketActivities
};
