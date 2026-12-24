
const Counter = require('../models/Counter');

const generateTicketNumber = async (organizationId) => {
  const year = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    {
      organizationId,
      year
    },
    {
      $inc: { sequence: 1 }
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true
    }
  );

  const sequence = String(counter.sequence).padStart(6, '0');

  return `OPS-${year}-${sequence}`;
};

module.exports = generateTicketNumber;
