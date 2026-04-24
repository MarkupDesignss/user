const db = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// ✅ REGISTER
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // 🔒 Validation
    if (!name || !email || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }

    // 🔍 Check if user exists
    const [existing] = await db.query("SELECT id FROM users WHERE email = ?", [
      email,
    ]);

    if (existing.length) {
      return res.status(400).json({ error: "Email already exists" });
    }

    // 🔐 Hash password
    const hash = await bcrypt.hash(password, 10);

    // ✅ Correct column name: full_name
    await db.query(
      "INSERT INTO users (full_name, email, password) VALUES (?, ?, ?)",
      [name, email, hash],
    );

    res.json({ message: "User created successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// ✅ LOGIN
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 🔒 Validation
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const [users] = await db.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);

    if (!users.length) {
      return res.status(400).json({ error: "User not found" });
    }

    const user = users[0];

    // ❗ Check password exists
    if (!user.password) {
      return res.status(400).json({ error: "No password set for this user" });
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(400).json({ error: "Wrong password" });
    }

    // 🔐 Token
    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }, // ✅ important
    );

    // ❗ Never send password back
    delete user.password;

    res.json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// exports.getAllUsers = async (req, res) => {
//   try {
//     const myId = req.user.id;
//     const [users] = await db.query(
//       "SELECT id, full_name as name, email, profilePicture FROM users WHERE id != ?",
//       [myId],
//     );
//     res.json(users);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// };
exports.getAllUsers = async (req, res) => {
  try {
    const myId = req.user.id;
    const [users] = await db.query(
      "SELECT id, full_name as name, email FROM users WHERE id != ?",
      [myId],
    );
    // Add a default profilePicture on the frontend if needed
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
