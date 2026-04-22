// backend/src/server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const db = require("./db");

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-production";
const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY || "";

// ---------- Load deployed contract info ----------
const contractJsonPath = path.join(__dirname, "contract.json");
let contractInfo = null;
if (fs.existsSync(contractJsonPath)) {
  contractInfo = JSON.parse(fs.readFileSync(contractJsonPath, "utf8"));
  console.log("Loaded contract at:", contractInfo.address);
} else {
  console.warn("No contract.json found yet. Deploy the contract first.");
}

// ---------- Provider & contract ----------
const provider = new ethers.JsonRpcProvider(RPC_URL);
let readContract = null;
let adminContract = null;

if (contractInfo) {
  readContract = new ethers.Contract(contractInfo.address, contractInfo.abi, provider);
  if (ADMIN_PRIVATE_KEY) {
    const adminWallet = new ethers.Wallet(ADMIN_PRIVATE_KEY, provider);
    adminContract = readContract.connect(adminWallet);
    console.log("Admin wallet configured:", adminWallet.address);
  }
}

// ---------- App setup ----------
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "*" }));
app.use(express.json({ limit: "100kb" }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 100 });
app.use("/api/", apiLimiter);

// ---------- Helpers ----------
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing auth token" });
  }
  try {
    const token = auth.slice(7);
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

function adminMiddleware(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: "Admin only" });
  next();
}

// ---------- Routes ----------

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, contract: contractInfo?.address || null });
});

/**
 * POST /api/auth/register
 * Off-chain voter identity creation. In a real system this would be tied to
 * verified government ID, student ID, employee record, etc. Here it's just
 * username + password for demo purposes.
 */
app.post("/api/auth/register", authLimiter, async (req, res) => {
  const { username, password, walletAddress } = req.body || {};
  if (!username || !password || !walletAddress) {
    return res.status(400).json({ error: "username, password, walletAddress required" });
  }
  if (!ethers.isAddress(walletAddress)) {
    return res.status(400).json({ error: "Invalid Ethereum address" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }

  const existing = db.getUserByUsername.get(username);
  if (existing) return res.status(409).json({ error: "Username taken" });

  const existingWallet = db.getUserByWallet.get(walletAddress.toLowerCase());
  if (existingWallet) return res.status(409).json({ error: "Wallet already bound" });

  const hash = await bcrypt.hash(password, 12);
  db.insertUser.run(username, hash, walletAddress.toLowerCase(), 0, 0);
  res.json({ ok: true });
});

/**
 * POST /api/auth/login
 * Returns a JWT to be used for subsequent registration/approval requests.
 */
app.post("/api/auth/login", authLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: "username and password required" });
  }
  const user = db.getUserByUsername.get(username);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      wallet: user.wallet_address,
      isAdmin: Boolean(user.is_admin),
    },
    JWT_SECRET,
    { expiresIn: "12h" }
  );

  res.json({
    token,
    user: {
      username: user.username,
      wallet: user.wallet_address,
      isAdmin: Boolean(user.is_admin),
      approved: Boolean(user.approved_onchain),
    },
  });
});

/**
 * GET /api/me — current user info
 */
app.get("/api/me", authMiddleware, (req, res) => {
  const user = db.getUserByUsername.get(req.user.username);
  if (!user) return res.status(404).json({ error: "not found" });
  res.json({
    username: user.username,
    wallet: user.wallet_address,
    isAdmin: Boolean(user.is_admin),
    approved: Boolean(user.approved_onchain),
  });
});

/**
 * GET /api/election — public election info from on-chain
 */
app.get("/api/election", async (_req, res) => {
  if (!readContract) return res.status(503).json({ error: "Contract not deployed" });
  try {
    const [config, candidates, status, totalVotes, totalRegistered] = await Promise.all([
      readContract.election(),
      readContract.getAllCandidates(),
      readContract.electionStatus(),
      readContract.totalVotes(),
      readContract.totalRegistered(),
    ]);

    res.json({
      address: contractInfo.address,
      title: config.title,
      startTime: Number(config.startTime),
      endTime: Number(config.endTime),
      finalized: config.finalized,
      status,
      totalVotes: Number(totalVotes),
      totalRegistered: Number(totalRegistered),
      candidates: candidates.map((c) => ({
        id: Number(c.id),
        name: c.name,
        description: c.description,
        voteCount: Number(c.voteCount),
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to read election state" });
  }
});

/**
 * GET /api/voter-status — is my wallet registered on-chain?
 */
app.get("/api/voter-status/:address", async (req, res) => {
  if (!readContract) return res.status(503).json({ error: "Contract not deployed" });
  const addr = req.params.address;
  if (!ethers.isAddress(addr)) return res.status(400).json({ error: "bad address" });
  try {
    const [registered, voted] = await Promise.all([
      readContract.isRegistered(addr),
      readContract.hasVoted(addr),
    ]);
    res.json({ registered, voted });
  } catch (e) {
    res.status(500).json({ error: "failed" });
  }
});

/**
 * POST /api/admin/approve-voter
 * Admin action: whitelist a user's wallet on-chain.
 * The admin wallet (configured via ADMIN_PRIVATE_KEY) actually pays gas.
 */
app.post("/api/admin/approve-voter", authMiddleware, adminMiddleware, async (req, res) => {
  if (!adminContract) return res.status(503).json({ error: "Admin wallet not configured" });
  const { username } = req.body || {};
  const user = db.getUserByUsername.get(username);
  if (!user) return res.status(404).json({ error: "user not found" });

  try {
    const tx = await adminContract.registerVoter(user.wallet_address);
    const receipt = await tx.wait();
    db.markApproved.run(user.id);
    res.json({ ok: true, txHash: receipt.hash });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.shortMessage || "tx failed" });
  }
});

/**
 * GET /api/admin/pending-voters — users who registered off-chain but aren't yet whitelisted
 */
app.get("/api/admin/pending-voters", authMiddleware, adminMiddleware, (_req, res) => {
  const rows = db.listPending.all();
  res.json(rows);
});

/**
 * GET /api/audit/votes — public audit log of all VoteCast events
 */
app.get("/api/audit/votes", async (_req, res) => {
  if (!readContract) return res.status(503).json({ error: "Contract not deployed" });
  try {
    const filter = readContract.filters.VoteCast();
    const events = await readContract.queryFilter(filter, 0, "latest");
    res.json(
      events.map((ev) => ({
        voter: ev.args.voter,
        candidateId: Number(ev.args.candidateId),
        timestamp: Number(ev.args.timestamp),
        txHash: ev.transactionHash,
        block: ev.blockNumber,
      }))
    );
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "audit query failed" });
  }
});

// ---------- Error handler ----------
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "internal error" });
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
