
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const organizationRoutes = require('./routes/organizationRoutes');
const authRoutes = require('./routes/authRoutes');
const { protect } = require('./middleware/authMiddleware');
const userRoutes = require('./routes/userRoutes');
const authorizeRoles = require('./middleware/roleMiddleware');
const ticketRoutes = require('./routes/ticketRoutes');


const mongoose = require('mongoose');


const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/organizations', organizationRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);


app.get('/', (req, res) => {
  res.send('Welcome to OpsDesk API!');
});

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'OpsDesk API',
    database:
      mongoose.connection.readyState === 1
        ? 'connected'
        : 'disconnected'
  });
});

const PORT = process.env.PORT || 4000;

async function startServer() {
  try {
    const mongoUri =
      process.env.MONGODB_URI ||
      'mongodb://127.0.0.1:27017/opsdesk';

    await mongoose.connect(mongoUri);

    console.log('MongoDB connected successfully');

    app.listen(PORT, () => {
      console.log(`OpsDesk API running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  }
}

app.get('/api/auth/me', protect, (req, res) => {
  res.json({
    success: true,
    message: 'You accessed a protected route',
    user: req.user
  });
});

app.get(
  '/api/admin/dashboard',
  protect,
  authorizeRoles('owner', 'admin'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Welcome to Admin Dashboard',
      role: req.user.role
    });
  }
);

app.get(
  '/api/agent/dashboard',
  protect,
  authorizeRoles('agent'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Welcome to Agent Dashboard',
      role: req.user.role
    });
  }
);

app.get(
  '/api/requester/dashboard',
  protect,
  authorizeRoles('requester'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Welcome to Requester Dashboard',
      role: req.user.role
    });
  }
);

startServer();
