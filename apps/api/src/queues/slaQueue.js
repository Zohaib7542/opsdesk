const { Queue } = require("bullmq");
const redisConnection = require("../config/redis");

const slaQueue = new Queue("sla-queue", {
  connection: redisConnection,
});

const scheduleSlaJobs = async (ticket) => {
  const ticketId = ticket._id.toString();

  const resolutionDueAt = new Date(
    ticket.resolutionDueAt
  ).getTime();

  // Send warning one hour before the deadline.
  const warningTime = resolutionDueAt - 60 * 60 * 1000;

  // Remove previously scheduled jobs for this ticket.
  await cancelSlaJobs(ticketId);

  await slaQueue.add(
    "sla-warning",
    {
      ticketId,
    },
    {
      jobId: `sla-warning-${ticketId}`,
      delay: Math.max(0, warningTime - Date.now()),
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5000,
      },
      removeOnComplete: true,
    }
  );

  await slaQueue.add(
    "sla-breach",
    {
      ticketId,
    },
    {
      jobId: `sla-breach-${ticketId}`,
      delay: Math.max(0, resolutionDueAt - Date.now()),
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5000,
      },
      removeOnComplete: true,
    }
  );
};

const cancelSlaJobs = async (ticketId) => {
  const jobTypes = ["sla-warning", "sla-breach"];

  for (const type of jobTypes) {
    const job = await slaQueue.getJob(
      `${type}-${ticketId}`
    );

    if (job) {
      await job.remove();
    }
  }
};

module.exports = {
  slaQueue,
  scheduleSlaJobs,
  cancelSlaJobs,
};