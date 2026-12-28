const Ticket = require("../models/Ticket");

const getDashboardStats = async (req, res) => {
  try {
    const match = {
      organizationId: req.user.organizationId,
    };

    if (req.user.role === "agent") {
      match.assignedTo = req.user.id;
    }

    if (req.user.role === "requester") {
      match.requesterId = req.user.id;
    }

    const [statusStats, priorityStats, overdueCount, total] =
      await Promise.all([
        Ticket.aggregate([
          { $match: match },
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
        ]),

        Ticket.aggregate([
          { $match: match },
          {
            $group: {
              _id: "$priority",
              count: { $sum: 1 },
            },
          },
        ]),

        Ticket.countDocuments({
          ...match,
          status: { $in: ["open", "in_progress"] },
          resolutionDueAt: { $lt: new Date() },
        }),

        Ticket.countDocuments(match),
      ]);

    return res.status(200).json({
      totalTickets: total,
      overdueTickets: overdueCount,
      statusStats,
      priorityStats,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = { getDashboardStats };