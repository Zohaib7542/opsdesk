const Ticket = require('../models/Ticket');
const User = require('../models/User');
const mongoose = require('mongoose');
const generateTicketNumber = require('../utils/generateTicketNumber');
const TicketActivity = require('../models/TicketActivity');
const getSlaDeadlines = require("../utils/getSlaDeadlines");
const {
  createNotification,
} = require("../services/notificationService");
const {
  scheduleSlaJobs,
  cancelSlaJobs,
} = require("../queues/slaQueue");

const STATUS_TRANSITIONS = {
  open: ['in_progress'],
  in_progress: ['resolved'],
  resolved: ['in_progress', 'closed'],
  closed: []
};

const createTicket = async (req, res) => {
  try {
    const {
      title,
      description,
      category
    } = req.body;
    const priority = req.body.priority || 'medium';

    // Validate input
    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Title and description are required'
      });
    }

    if (
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      !title.trim() ||
      !description.trim() ||
      title.length > 150 ||
      description.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket title or description'
      });
    }

    const validCategories = [
      'hardware',
      'software',
      'network',
      'access',
      'other'
    ];

    const validPriorities = [
      'low',
      'medium',
      'high',
      'critical'
    ];

    if (category && !validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket category'
      });
    }

    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket priority'
      });
    }

    const deadlines = getSlaDeadlines(priority);

    // Generate ticket number
    const ticketNumber = await generateTicketNumber(
      req.user.organizationId
    );

    // Create ticket
    const ticket = await Ticket.create({
      ticketNumber,
      organizationId: req.user.organizationId,
      title: title.trim(),
      description: description.trim(),
      category: category || 'other',
      priority,
      requesterId: req.user.id,
      firstResponseDueAt: deadlines.firstResponseDueAt,
      resolutionDueAt: deadlines.resolutionDueAt
    });
    await TicketActivity.create({
      organizationId: req.user.organizationId,
      ticketId: ticket._id,
      performedBy: req.user.id,
      action: 'created',
      description: 'Ticket was created'
    });
    await scheduleSlaJobs(ticket);

    return res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      data: ticket
    });
    

  } catch (error) {
    console.error('Create ticket error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to create ticket'
    });
  }
};


const getAllTickets = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const skip = (page - 1) * limit;

    const filter = {
      organizationId: req.user.organizationId
    };

    // Restrict results based on role
    if (req.user.role === 'requester') {
      filter.requesterId = req.user.id;
    } else if (req.user.role === 'agent') {
      filter.assignedTo = req.user.id;
    }

    // Optional filters
    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.priority) {
      filter.priority = req.query.priority;
    }

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('requesterId', 'name email')
        .populate('assignedTo', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Ticket.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      },
      data: tickets
    });

  } catch (error) {
    console.error('Get tickets error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch tickets'
    });
  }
};



const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID'
      });
    }

    const filter = {
      _id: id,
      organizationId: req.user.organizationId
    };

    if (req.user.role === 'requester') {
      filter.requesterId = req.user.id;
    } else if (req.user.role === 'agent') {
      filter.assignedTo = req.user.id;
    }

    const ticket = await Ticket.findOne(filter)
      .populate('requesterId', 'name email')
      .populate('assignedTo', 'name email');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: ticket
    });

  } catch (error) {
    console.error('Get ticket error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch ticket'
    });
  }
};


const assignTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { agentId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id) ||
        !mongoose.Types.ObjectId.isValid(agentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket or agent ID'
      });
    }

    // Verify agent belongs to the same organization
    const agent = await User.findOne({
      _id: agentId,
      organizationId: req.user.organizationId,
      role: 'agent',
      isActive: true
    });

    if (!agent) {
      return res.status(404).json({
        success: false,
        message: 'Active agent not found in this organization'
      });
    }

    const ticket = await Ticket.findOne({
      _id: id,
      organizationId: req.user.organizationId
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    const oldAssignedTo = ticket.assignedTo;
    ticket.assignedTo = agent._id;
    await ticket.save();

    await TicketActivity.create({
      organizationId: req.user.organizationId,
      ticketId: ticket._id,
      performedBy: req.user.id,
      action: 'assigned',
      oldValue: oldAssignedTo
        ? oldAssignedTo.toString()
        : null,
      newValue: agent._id.toString(),
      description: 'Ticket assigned to an agent'
    });

    await createNotification({
      organizationId: ticket.organizationId,
      recipientId: ticket.assignedTo,
      ticketId: ticket._id,
      type: "ticket_assigned",
      title: "New ticket assigned",
      message: `You have been assigned ticket ${ticket.ticketNumber}`,
    });

    await ticket.populate('requesterId', 'name email');
    await ticket.populate('assignedTo', 'name email');

    return res.status(200).json({
      success: true,
      message: 'Ticket assigned successfully',
      data: ticket
    });

  } catch (error) {
    console.error('Assign ticket error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to assign ticket'
    });
  }
};


const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID'
      });
    }

    const allowedStatuses = [
      'open',
      'in_progress',
      'resolved',
      'closed'
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket status'
      });
    }

    const filter = {
      _id: id,
      organizationId: req.user.organizationId
    };

    // Agents can only update tickets assigned to them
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

    const oldStatus = ticket.status;
    ticket.status = status;

    if (status === 'resolved') {
      ticket.resolvedAt = new Date();
    } else {
      ticket.resolvedAt = null;
    }

    await ticket.save();

    if (oldStatus !== status) {
      await TicketActivity.create({
        organizationId: req.user.organizationId,
        ticketId: ticket._id,
        performedBy: req.user.id,
        action: 'status_changed',
        oldValue: oldStatus,
        newValue: status,
        description: `Ticket status changed from ${oldStatus} to ${status}`
      });
    }
    await createNotification({
      organizationId: ticket.organizationId,
      recipientId: ticket.requesterId,
      ticketId: ticket._id,
      type: "ticket_status_changed",
      title: "Ticket status updated",
      message: `Your ticket ${ticket.ticketNumber} is now ${ticket.status}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Ticket status updated successfully',
      data: ticket
    });

  } catch (error) {
    console.error('Update ticket status error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update ticket status'
    });
  }
};

const updateTicketPriority = async (req, res) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID'
      });
    }

    const allowedPriorities = ['low', 'medium', 'high', 'critical'];

    if (!allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket priority'
      });
    }

    const ticket = await Ticket.findOne({
      _id: id,
      organizationId: req.user.organizationId
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    const oldPriority = ticket.priority;

    if (oldPriority !== priority) {
      const deadlines = getSlaDeadlines(priority);
      ticket.priority = priority;
      ticket.firstResponseDueAt = deadlines.firstResponseDueAt;
      ticket.resolutionDueAt = deadlines.resolutionDueAt;
      await ticket.save();

      if (
        ticket.status !== "resolved" &&
        ticket.status !== "closed"
      ) {
        await scheduleSlaJobs(ticket);
      }

      await TicketActivity.create({
        organizationId: req.user.organizationId,
        ticketId: ticket._id,
        performedBy: req.user.id,
        action: 'priority_changed',
        oldValue: oldPriority,
        newValue: priority,
        description: `Ticket priority changed from ${oldPriority} to ${priority}`
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Ticket priority updated successfully',
      data: ticket
    });
  } catch (error) {
    console.error('Update ticket priority error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update ticket priority'
    });
  }
};

const getOverdueTickets = async (req, res) => {
  try {
    const now = new Date();

    const query = {
      organizationId: req.user.organizationId,
      status: { $in: ["open", "in_progress"] },
      resolutionDueAt: { $lt: now },
    };

    // Agents only see their assigned tickets.
    if (req.user.role === "agent") {
      query.assignedTo = req.user.id;
    }

    // Requesters only see their own tickets.
    if (req.user.role === "requester") {
      query.requesterId = req.user.id;
    }

    const tickets = await Ticket.find(query)
      .populate("requesterId", "name email")
      .populate("assignedTo", "name email")
      .sort({ resolutionDueAt: 1 });

    return res.status(200).json({
      count: tickets.length,
      tickets,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  createTicket,
  getAllTickets,
  getTicketById,
  assignTicket,
  updateTicketStatus,
  updateTicketPriority,
  getOverdueTickets
};