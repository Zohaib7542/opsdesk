const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const TicketActivity = require('../models/TicketActivity');
const mongoose = require('mongoose');


const addComment = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { message, type = 'public' } = req.body;

    if (!mongoose.Types.ObjectId.isValid(ticketId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID'
      });
    }

    if (
      typeof message !== 'string' ||
      !message.trim() ||
      message.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: 'Comment must contain 1-5000 characters'
      });
    }

    if (!['public', 'internal'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid comment type'
      });
    }

    // Requesters cannot create internal notes
    if (type === 'internal' && req.user.role === 'requester') {
      return res.status(403).json({
        success: false,
        message: 'Requesters cannot create internal notes'
      });
    }

    // Find ticket within organization
    const filter = {
      _id: ticketId,
      organizationId: req.user.organizationId
    };

    if (req.user.role === 'requester') {
      filter.requesterId = req.user.id;
    }

    if (req.user.role === 'agent') {
      filter.assignedTo = req.user.id;
    }

    const ticket = await Ticket.findOne(filter);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    if (['resolved', 'closed'].includes(ticket.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot comment on a resolved or closed ticket'
      });
    }

    // Create comment
    const comment = await Comment.create({
      organizationId: req.user.organizationId,
      ticketId: ticket._id,
      authorId: req.user.id,
      message: message.trim(),
      type
    });

    // Record activity
    await TicketActivity.create({
      organizationId: req.user.organizationId,
      ticketId: ticket._id,
      performedBy: req.user.id,
      action: 'comment_added',
      description: type === 'internal'
        ? 'Internal note added'
        : 'Public comment added'
    });

    return res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: comment
    });

  } catch (error) {
    console.error('Add comment error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to add comment'
    });
  }
};

const getComments = async (req, res) => {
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

    const commentFilter = {
      organizationId: req.user.organizationId,
      ticketId: ticket._id
    };

    // Requesters must never see internal notes
    if (req.user.role === 'requester') {
      commentFilter.type = 'public';
    }

    const comments = await Comment.find(commentFilter)
      .populate('authorId', 'name email role')
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      total: comments.length,
      data: comments
    });

  } catch (error) {
    console.error('Get comments error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch comments'
    });
  }
};


module.exports = {
  addComment,
  getComments
};