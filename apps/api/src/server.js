
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const organizationRoutes = require('./routes/organizationRoutes');
const authRoutes = require('./routes/authRoutes');
const { protect } = require('./middleware/authMiddleware');
const userRoutes = require('./routes/userRoutes');
const authorizeRoles = require('./middleware/roleMiddleware');
const ticketRoutes = require('./routes/ticketRoutes');
const commentRoutes = require('./routes/commentRoutes');
const activityRoutes = require('./routes/activityRoutes');
const dashboardRoutes = require("./routes/dashboardRoutes");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("./models/User");
const { setIO } = require("./config/socket");
const notificationRoutes = require("./routes/notificationRoutes");
const helmet = require("helmet");
const { apiLimiter, } = require("./middleware/rateLimitMiddleware");


const mongoose = require('mongoose');


const app = express();

app.use(cors());
app.use(express.json());
app.use(helmet());
app.use(apiLimiter);

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});
setIO(io);


app.use('/api/organizations', organizationRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/activities', activityRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);


// Socket.IO authentication middleware

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findOne({
      _id: decoded.sub,
      organizationId: decoded.organizationId,
      isActive: true,
    }).select("_id organizationId role");

    if (!user) {
      return next(new Error("User not authorized"));
    }

    socket.user = user;

    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
});

io.on("connection", (socket) => {
  const user = socket.user;

  const organizationRoom =
    `organization:${user.organizationId}`;

  const userRoom = `user:${user._id}`;

  socket.join(organizationRoom);
  socket.join(userRoom);

  console.log(`User connected: ${user._id}`);

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${user._id}`);
  });
});

// ------------------------------------------------------------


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

    httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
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
