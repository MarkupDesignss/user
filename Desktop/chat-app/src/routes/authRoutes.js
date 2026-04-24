const router = require("express").Router();
const authController = require("../controllers/authController"); // 👈 import the controller
const auth = require("../middleware/auth"); // 👈 ensure auth middleware is imported

// Public routes
router.post("/register", authController.register);
router.post("/login", authController.login);

// Protected route – requires auth middleware
router.get("/users", auth, authController.getAllUsers);

module.exports = router;
