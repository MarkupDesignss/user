const db = require("../config/db");

exports.getMessages = async (req, res) => {
  const { userId } = req.params;
  const myId = req.user.id;

  const [messages] = await db.query(
    `SELECT * FROM chats 
     WHERE (sender_id=? AND receiver_id=?) 
     OR (sender_id=? AND receiver_id=?)
     ORDER BY created_at ASC`,
    [myId, userId, userId, myId],
  );

  res.json(messages);
};
exports.getConversations = async (req, res) => {
  try {
    const myId = req.user.id;
    // Get distinct users you have chatted with, plus last message
    const [rows] = await db.query(
      `SELECT 
        CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS other_user_id,
        MAX(created_at) AS last_message_time,
        (SELECT message FROM chats c2 
         WHERE (c2.sender_id = ? AND c2.receiver_id = other_user_id)
            OR (c2.sender_id = other_user_id AND c2.receiver_id = ?)
         ORDER BY created_at DESC LIMIT 1) AS last_message
      FROM chats
      WHERE sender_id = ? OR receiver_id = ?
      GROUP BY other_user_id
      ORDER BY last_message_time DESC`,
      [myId, myId, myId, myId, myId]
    );

    if (!rows.length) return res.json([]);

    const userIds = rows.map(r => r.other_user_id);
    const [users] = await db.query(`SELECT id, full_name as name, profilePicture FROM users WHERE id IN (?)`, [userIds]);
    const userMap = Object.fromEntries(users.map(u => [u.id, u]));

    const conversations = rows.map(row => ({
      id: row.other_user_id,
      name: userMap[row.other_user_id]?.name || 'Unknown',
      avatar: userMap[row.other_user_id]?.profilePicture || null,
      lastMessage: row.last_message || '',
      lastMessageTime: row.last_message_time,
    }));

    res.json(conversations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
// 👇 ADD THIS FUNCTION
exports.sendMessage = async (req, res) => {
  try {
    const senderId = req.user.id;
    const receiverId = parseInt(req.params.userId);
    const { message } = req.body;

    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Message cannot be empty" });
    }

    const [result] = await db.query(
      "INSERT INTO chats (sender_id, receiver_id, message) VALUES (?, ?, ?)",
      [senderId, receiverId, message],
    );

    const messageData = {
      id: result.insertId,
      senderId,
      receiverId,
      message,
      createdAt: new Date().toISOString(),
    };

    // Optional: emit via socket.io if receiver online
    const onlineUsers = req.app.get("onlineUsers");
    const receiverSockets = onlineUsers?.get(receiverId);
    const io = req.app.get("io");
    if (receiverSockets && io) {
      receiverSockets.forEach((socketId) => {
        io.to(socketId).emit("receiveMessage", messageData);
      });
    }

    res.status(201).json({ success: true, message: messageData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
