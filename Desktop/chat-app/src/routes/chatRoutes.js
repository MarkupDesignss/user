const router = require("express").Router();
const chat = require("../controllers/chatController");
const auth = require("../middleware/auth");

router.get("/:userId", auth, chat.getMessages);
router.post("/:userId/send", auth, chat.sendMessage);
router.get("/conversations", auth, chat.getConversations);
module.exports = router;
console.log("✅ POST /api/chat/:userId/send route registered");
