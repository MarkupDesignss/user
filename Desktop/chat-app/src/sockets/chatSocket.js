const db = require("../config/db");

// onlineUsers is passed from server.js, no local definition
module.exports = (io, onlineUsers) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // ✅ JOIN USER (multi-device support)
    socket.on("join", () => {
      const userId = socket.user.id;
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId).add(socket.id);
      io.emit("onlineUsers", Array.from(onlineUsers.keys()));
    });

    // ✅ SEND MESSAGE (real‑time only – database insert is done via REST POST)
    socket.on("sendMessage", async (data, callback) => {
      try {
        const senderId = socket.user.id;
        const { receiverId, message } = data;

        // Create a temporary message object for immediate display
        // The actual saved message from REST will replace this later
        const tempMessageData = {
          id: Date.now(), // temporary ID
          senderId,
          receiverId,
          message,
          createdAt: new Date(),
        };

        // Emit to receiver (ALL devices)
        const receiverSockets = onlineUsers.get(receiverId);
        if (receiverSockets) {
          receiverSockets.forEach((sockId) => {
            io.to(sockId).emit("receiveMessage", tempMessageData);
          });
        }

        // Acknowledge back to sender (optional)
        callback({ success: true });
      } catch (err) {
        console.error(err);
        callback({ success: false });
      }
    });

    // ✅ TYPING
    socket.on("typing", ({ senderId, receiverId }) => {
      const receiverSockets = onlineUsers.get(receiverId);
      if (receiverSockets) {
        receiverSockets.forEach((sockId) => {
          io.to(sockId).emit("typing", senderId);
        });
      }
    });

    // ✅ STOP TYPING
    socket.on("stopTyping", ({ senderId, receiverId }) => {
      const receiverSockets = onlineUsers.get(receiverId);
      if (receiverSockets) {
        receiverSockets.forEach((sockId) => {
          io.to(sockId).emit("stopTyping", senderId);
        });
      }
    });

    // ✅ READ RECEIPT
    socket.on("markAsRead", async ({ messageId, senderId }) => {
      await db.query(`UPDATE chats SET is_read = 1 WHERE id = ?`, [messageId]);

      const senderSockets = onlineUsers.get(senderId);
      if (senderSockets) {
        senderSockets.forEach((sockId) => {
          io.to(sockId).emit("messageRead", messageId);
        });
      }
    });

    // ✅ DISCONNECT
    socket.on("disconnect", () => {
      for (let [userId, sockets] of onlineUsers.entries()) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      io.emit("onlineUsers", Array.from(onlineUsers.keys()));
    });
  });
};
