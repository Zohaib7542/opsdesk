require("dotenv").config();

const { Worker } = require("bullmq");

const redisConnection = require("../config/redis");

const Ticket = require("../models/Ticket");
const User = require("../models/User");

const {
  createNotification,
} = require("../services/notificationService");

const worker = new Worker(
  "sla-queue",
  async (job) => {
    const { ticketId } = job.data;

    console.log(
      `Processing job: ${job.name}`,
      ticketId
    );

    const ticket = await Ticket.findById(ticketId);

    if (!ticket) {
      console.log("Ticket not found");
      return;
    }

    // Resolved and closed tickets don't need SLA alerts.
    if (
      ticket.status === "resolved" ||
      ticket.status === "closed"
    ) {
      console.log("Ticket already completed");
      return;
    }

    const isBreach = job.name === "sla-breach";

    // Warning jobs should not run after the deadline.
    if (
      !isBreach &&
      new Date(ticket.resolutionDueAt) <= new Date()
    ) {
      return;
    }

    // Determine who should receive the notification.
    let recipients = [];

    if (ticket.assignedTo) {
      recipients = [ticket.assignedTo];
    } else {
      const admins = await User.find({
        organizationId: ticket.organizationId,
        role: { $in: ["owner", "admin"] },
        isActive: true,
      }).select("_id");

      recipients = admins.map((admin) => admin._id);
    }

    const notificationType = isBreach
      ? "sla_breached"
      : "sla_warning";

    const title = isBreach
      ? "SLA deadline breached"
      : "SLA deadline approaching";

    const message = isBreach
      ? `Ticket ${ticket.ticketNumber} has breached its resolution SLA`
      : `Ticket ${ticket.ticketNumber} is approaching its resolution deadline`;

    for (const recipientId of recipients) {
      await createNotification({
        organizationId: ticket.organizationId,
        recipientId,
        ticketId: ticket._id,
        type: notificationType,
        title,
        message,
      });
    }

    console.log(
      `Completed ${job.name} for ${ticket.ticketNumber}`
    );
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

worker.on("completed", (job) => {
  console.log(`Job completed: ${job.id}`);
});

worker.on("failed", (job, error) => {
  console.error(
    `Job failed: ${job?.id}`,
    error.message
  );
});

console.log("OpsDesk SLA worker started");

process.on("SIGINT", async () => {
  await worker.close();
  await redisConnection.quit();
  process.exit(0);
});