const express = require("express");
const session = require("express-session");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const DB_FILE = path.join(DATA_DIR, "campusfind.json");
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ students: [], items: [] }, null, 2));

function readDB() { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
function writeDB(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function publicStudent(s) { return { id: s.id, name: s.name, email: s.email, collegeId: s.collegeId, phone: s.phone }; }

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  name: "campusfind.sid",
  secret: process.env.SESSION_SECRET || "change-this-campusfind-secret-before-deployment",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));
app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(path.join(ROOT, "public")));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase())
});
const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) return cb(new Error("Only JPG, PNG, and WEBP images are allowed."));
    cb(null, true);
  }
});
const requireLogin = (req, res, next) => {
  if (!req.session.studentId) return res.status(401).json({ success: false, message: "Please log in first." });
  next();
};

app.get("/api/health", (_, res) => res.json({ success: true, message: "CampusFind backend is running." }));

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, collegeId, phone, password, acceptedTerms } = req.body;
    if (!name || !email || !collegeId || !phone || !password || !acceptedTerms)
      return res.status(400).json({ success: false, message: "Complete every field and accept the Terms & Safety Rules." });
    if (!/^\d{10}$/.test(phone)) return res.status(400).json({ success: false, message: "Enter a valid 10-digit phone number." });
    if (password.length < 8) return res.status(400).json({ success: false, message: "Password must contain at least 8 characters." });
    const db = readDB();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.students.some(s => s.email === normalizedEmail || s.collegeId.toLowerCase() === collegeId.trim().toLowerCase()))
      return res.status(409).json({ success: false, message: "That email or college ID is already registered." });
    const student = {
      id: crypto.randomUUID(), name: name.trim(), email: normalizedEmail,
      collegeId: collegeId.trim(), phone, passwordHash: await bcrypt.hash(password, 10),
      createdAt: new Date().toISOString()
    };
    db.students.push(student); writeDB(db);
    req.session.studentId = student.id;
    req.session.save(err => {
      if (err) return res.status(500).json({ success: false, message: "Account created, but session could not be started. Please log in." });
      res.status(201).json({ success: true, student: publicStudent(student) });
    });
  } catch (e) { res.status(500).json({ success: false, message: "Could not create account." }); }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const db = readDB();
  const student = db.students.find(s => s.email === String(email || "").trim().toLowerCase());
  if (!student || !(await bcrypt.compare(password || "", student.passwordHash)))
    return res.status(401).json({ success: false, message: "Incorrect email or password." });
  req.session.studentId = student.id;
  req.session.save(err => {
    if (err) return res.status(500).json({ success: false, message: "Login session could not be saved. Try again." });
    res.json({ success: true, student: publicStudent(student) });
  });
});

app.get("/api/auth/me", (req, res) => {
  if (!req.session.studentId) return res.json({ success: true, student: null });
  const student = readDB().students.find(s => s.id === req.session.studentId);
  res.json({ success: true, student: student ? publicStudent(student) : null });
});
app.post("/api/auth/logout", (req, res) => req.session.destroy(() => {
  res.clearCookie("campusfind.sid"); res.json({ success: true });
}));

app.get("/api/items", (req, res) => {
  const db = readDB();
  const q = String(req.query.q || "").toLowerCase();
  const category = String(req.query.category || "all").toLowerCase();
  const status = String(req.query.status || "all").toLowerCase();
  let items = db.items.filter(item => {
    const haystack = [item.name, item.description, item.location, item.category].join(" ").toLowerCase();
    return (!q || haystack.includes(q)) &&
      (category === "all" || item.category.toLowerCase() === category) &&
      (status === "all" || item.status.toLowerCase() === status);
  });
  const sort = req.query.sort || "newest";
  items.sort((a,b) => sort === "oldest" ? new Date(a.createdAt)-new Date(b.createdAt) : new Date(b.createdAt)-new Date(a.createdAt));
  res.json({ success: true, items: items.map(i => ({ ...i, owner: publicStudent(db.students.find(s => s.id === i.studentId) || {}) })) });
});

app.post("/api/items", requireLogin, upload.single("image"), (req, res) => {
  const { name, category, location, itemDate, description } = req.body;
  if (!name || !category || !location || !itemDate || !description)
    return res.status(400).json({ success: false, message: "Please complete all required item details." });
  const db = readDB();
  const item = {
    id: crypto.randomUUID(), studentId: req.session.studentId,
    name: name.trim(), category, location: location.trim(), itemDate,
    description: description.trim(), image: req.file ? `/uploads/${req.file.filename}` : "",
    status: "Available", createdAt: new Date().toISOString()
  };
  db.items.push(item); writeDB(db);
  res.status(201).json({ success: true, item });
});

app.get("/api/items/:id", (req, res) => {
  const db = readDB();
  const item = db.items.find(i => i.id === req.params.id);
  if (!item) return res.status(404).json({ success: false, message: "Item not found." });
  const owner = db.students.find(s => s.id === item.studentId);
  const isOwner = req.session.studentId === item.studentId;
  res.json({ success: true, item: { ...item, owner: owner ? (isOwner ? publicStudent(owner) : { name: owner.name, phone: owner.phone }) : null } });
});

app.delete("/api/items/:id", requireLogin, (req, res) => {
  const db = readDB();
  const index = db.items.findIndex(i => i.id === req.params.id);
  if (index < 0) return res.status(404).json({ success: false, message: "Item not found." });
  if (db.items[index].studentId !== req.session.studentId)
    return res.status(403).json({ success: false, message: "You can remove only your own listing." });
  const [removed] = db.items.splice(index, 1);
  if (removed.image) {
    const imagePath = path.join(ROOT, removed.image.replace(/^\//, ""));
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  }
  writeDB(db);
  res.json({ success: true, message: "Your listing was removed." });
});

app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(400).json({ success: false, message: err.message || "Something went wrong." });
});

app.listen(PORT, () => console.log(`CampusFind running at http://localhost:${PORT}`));
