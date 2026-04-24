require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const jwt = require("jsonwebtoken");

const app = express();
const server = http.createServer(app);

// ✅ CORS
app.use(cors({ origin: "*" }));
app.use(express.json());

// ✅ Socket.IO setup
const io = require("socket.io")(server, {
  cors: { origin: "*" },
});

// ✅ Create a shared onlineUsers Map
const onlineUsers = new Map();

// ✅ Attach io and onlineUsers to app so routes can access them
app.set("io", io);
app.set("onlineUsers", onlineUsers);

// ✅ Socket Authentication
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Unauthorized"));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    next();
  } catch (err) {
    return next(new Error("Unauthorized"));
  }
});

// ✅ Attach socket logic – pass the shared onlineUsers map
require("./sockets/chatSocket")(io, onlineUsers); // 👈 modified

// ✅ Routes (after app.set)
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/chat", require("./routes/chatRoutes"));

// ✅ Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal Server Error" });
});

// ✅ Start Server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
