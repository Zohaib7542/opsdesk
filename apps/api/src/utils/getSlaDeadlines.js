const SLA_TARGETS = {
  critical: {
    responseHours: 1,
    resolutionHours: 4,
  },
  high: {
    responseHours: 4,
    resolutionHours: 12,
  },
  medium: {
    responseHours: 8,
    resolutionHours: 24,
  },
  low: {
    responseHours: 24,
    resolutionHours: 72,
  },
};

function getSlaDeadlines(priority, createdAt = new Date()) {
  const target = SLA_TARGETS[priority];

  if (!target) {
    throw new Error("Invalid ticket priority");
  }

  const firstResponseDueAt = new Date(
    createdAt.getTime() +
      target.responseHours * 60 * 60 * 1000
  );

  const resolutionDueAt = new Date(
    createdAt.getTime() +
      target.resolutionHours * 60 * 60 * 1000
  );

  return {
    firstResponseDueAt,
    resolutionDueAt,
  };
}

module.exports = getSlaDeadlines;