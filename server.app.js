/**
 * ==============================================================================
 * FULL-STACK BACKEND SERVER (server.js)
 * Database: Self-contained Local SQLite VPS Database (./data/worldexaglobal.db)
 * Environment: dotenv (.env)
 * Web Framework: Express.js
 * ==============================================================================
 */

import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  DB_FILE_PATH,
  CHAT_UPLOADS_DIR,
  ensureChatUploadsDir,
  bootstrapDatabase,
  normalizeWallet,
  resolveEffectiveTodayCount,
  getAllUsers,
  findUserByIdentifier,
  findUserForLogin,
  findMemberByInviteOrIdentity,
  saveUser,
  updateUserFields,
  getDeletedUserUids,
  deleteUserCompletely,
  getAllDeposits,
  getDepositById,
  upsertDeposit,
  getOrders,
  findOrderByIdOrNo,
  upsertOrder,
  clearIncompleteOrdersForUser,
  getComboRules,
  replaceComboRulesForUser,
  getAllWithdrawals,
  getWithdrawalsByUser,
  getWithdrawalById,
  getWithdrawalsForUser,
  insertWithdrawalRecord,
  upsertWithdrawalRecord,
  getChatMessages,
  findChatMessageById,
  insertChatMessage,
  markChatMessagesRead,
  saveChatUpload,
  getChatUpload,
  getAllMonitoringRecords,
  getMonitoringRecordByUid,
  upsertMonitoringRow,
  insertCustomerNotice,
  getCustomerNotices,
  markCustomerNoticesRead,
  markCustomerNoticeReadById,
  deleteCustomerNotice,
  runTransaction,
  closeDatabase,
} from './db/sqlite.js';

// 1. Load environment variables from .env file
dotenv.config();

const parseCliFlag = (flagName) => {
  const idx = process.argv.indexOf(flagName);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eqArg = process.argv.find((a) => a.startsWith(`${flagName}=`));
  return eqArg ? eqArg.slice(flagName.length + 1) : undefined;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);

const cliPort = Number(parseCliFlag('--port'));
const PORT = Number((Number.isFinite(cliPort) && cliPort > 0 ? cliPort : 0) || process.env.PORT || 5000);
const HOST = String(process.env.HOST || parseCliFlag('--host') || '0.0.0.0');

// Explicit CORS Middleware with Origin Reflection, Full Headers & 204 Preflight Handling
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD'
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-admin-token, Access-Control-Request-Method, Access-Control-Request-Headers'
  );
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Content-Length, Content-Range, X-Content-Range, Authorization, x-admin-token'
  );

  // Return status 204 on preflight OPTIONS requests immediately
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// Fallback cors package handler
app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH', 'HEAD'],
    allowedHeaders: [
      'Origin',
      'X-Requested-With',
      'Content-Type',
      'Accept',
      'Authorization',
      'x-admin-token',
      'Access-Control-Request-Method',
      'Access-Control-Request-Headers',
    ],
    optionsSuccessStatus: 204,
  })
);
app.options('*', (req, res) => res.status(204).end());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ==============================================================================
// 2. INITIAL SEED DATA & LOCAL SQLITE DATABASE BOOTSTRAP
// ==============================================================================

const SEEDED_MEMBERS = [
  {
    id: 'user_jackal_232602',
    uid: '232602',
    username: 'Jackal',
    password: 'password123',
    withdrawalPassword: '654321',
    inviteCode: '232602',
    referredBy: 'SYS888',
    balance: 500.0,
    totalDeposit: 500.0,
    totalWithdrawal: 0.0,
    createdAt: '2026-05-01 10:00:00',
    vipLevel: 1,
    status: 'active',
    workPermission: true,
    cycleApprovedByAdmin: true,
  },
  { uid: '925886', username: 'Hanif8989', password: 'password123', inviteCode: '925886', referredBy: 'SYS888', balance: 479.31, totalDeposit: 450.0, totalWithdrawal: 0.0, vipLevel: 1, status: 'active', workPermission: true, cycleApprovedByAdmin: true },
  { uid: '771101', username: 'Karim_88', password: 'password123', inviteCode: '771101', referredBy: '925886', balance: 150.0, totalDeposit: 250.0, totalWithdrawal: 100.0, createdAt: '2026-05-12 10:00:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771102', username: 'Rafiq_21', password: 'password123', inviteCode: '771102', referredBy: '925886', balance: 300.0, totalDeposit: 500.0, totalWithdrawal: 200.0, createdAt: '2026-05-20 11:30:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771105', username: 'Sumon_77', password: 'password123', inviteCode: '771105', referredBy: '925886', balance: 0.0, totalDeposit: 0.0, totalWithdrawal: 0.0, createdAt: '2026-06-02 09:15:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771103', username: 'Nasrin_09', password: 'password123', inviteCode: '771103', referredBy: '771101', balance: 80.0, totalDeposit: 120.0, totalWithdrawal: 40.0, createdAt: '2026-05-18 14:00:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771104', username: 'Jahid_55', password: 'password123', inviteCode: '771104', referredBy: '771101', balance: 150.0, totalDeposit: 300.0, totalWithdrawal: 150.0, createdAt: '2026-05-25 16:45:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771106', username: 'Mitu_43', password: 'password123', inviteCode: '771106', referredBy: '771102', balance: 80.0, totalDeposit: 80.0, totalWithdrawal: 0.0, createdAt: '2026-06-10 12:10:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771107', username: 'Rakib_16', password: 'password123', inviteCode: '771107', referredBy: '771103', balance: 40.0, totalDeposit: 60.0, totalWithdrawal: 20.0, createdAt: '2026-06-05 13:20:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '771108', username: 'Shanta_30', password: 'password123', inviteCode: '771108', referredBy: '771104', balance: 0.0, totalDeposit: 0.0, totalWithdrawal: 0.0, createdAt: '2026-06-15 15:30:00', vipLevel: 0, status: 'active', workPermission: false },
  { uid: '819203', username: 'VIP_Trader25', password: 'password123', inviteCode: '819203', referredBy: 'SYS888', balance: 550.0, totalDeposit: 550.0, totalWithdrawal: 0.0, vipLevel: 2, status: 'active', workPermission: false },
  { uid: '772109', username: 'Newbie_VIP0', password: 'password123', inviteCode: '772109', referredBy: 'SYS100', balance: 0.0, totalDeposit: 0.0, totalWithdrawal: 0.0, vipLevel: 0, status: 'active', workPermission: false },
  { uid: '381942', username: 'Cycle2_Trader', password: 'password123', inviteCode: '381942', referredBy: 'SYS888', balance: 35.0, totalDeposit: 35.0, totalWithdrawal: 0.0, vipLevel: 1, status: 'active', workPermission: true, cycleApprovedByAdmin: true },
  { uid: '888001', username: 'Demo_Trader', password: 'password123', inviteCode: '888001', referredBy: 'ADMIN_DEMO', balance: 300.0, totalDeposit: 300.0, totalWithdrawal: 0.0, vipLevel: 1, status: 'active', isDemoAccount: true, workPermission: true, cycleApprovedByAdmin: true },
  { uid: '998811', username: 'Whale_Investor50k', password: 'password123', inviteCode: '998811', referredBy: 'SYS888', balance: 58500.0, totalDeposit: 58500.0, totalWithdrawal: 0.0, vipLevel: 3, status: 'active', workPermission: true, cycleApprovedByAdmin: true },
];

const SEEDED_DEPOSITS = [];

const SEEDED_WITHDRAWALS = [
  {
    id: 'wd_201',
    userId: 'user_1',
    userUid: '925886',
    username: 'Hanif8989',
    amount: 80.0,
    feePercent: 5,
    feeAmount: 4.0,
    netAmount: 76.0,
    currency: 'USDT',
    protocol: 'TRC-20',
    walletAddress: 'TYDzsYUEpvnYmQk4zGP9sWWcTEd36mDksB',
    status: 'completed',
    createdAt: '2026-02-13 18:00:00',
    reviewedAt: '2026-02-13 18:20:00',
    reviewedBy: 'sub_finance',
  },
  {
    id: 'wd_202',
    userId: 'user_3',
    userUid: '637184',
    username: 'Marcus_T',
    amount: 30.0,
    feePercent: 5,
    feeAmount: 1.5,
    netAmount: 28.5,
    currency: 'USDT',
    protocol: 'TRC-20',
    walletAddress: 'TPL6q7A2Z9vT3f84xM7Q6e8a1B5c3E7g9J',
    status: 'completed',
    createdAt: '2026-02-21 01:15:20',
    reviewedAt: '2026-02-21 01:20:00',
    reviewedBy: 'sub_finance',
  },
  {
    id: 'wd_203',
    userId: 'user_2',
    userUid: '418290',
    username: 'Elena_Crypto',
    amount: 150.0,
    feePercent: 5,
    feeAmount: 7.5,
    netAmount: 142.5,
    currency: 'USDT',
    protocol: 'TRC-20',
    walletAddress: 'TYDzsYUEpvnYmQk4zGP9sWWcTEd36mDksB',
    status: 'completed',
    createdAt: '2026-02-15 14:00:00',
    reviewedAt: '2026-02-15 14:15:00',
    reviewedBy: 'admin',
  },
  {
    id: 'wd_204',
    userId: 'user_l2_1',
    userUid: '529104',
    username: 'Lucas_Defi',
    amount: 60.0,
    feePercent: 5,
    feeAmount: 3.0,
    netAmount: 57.0,
    currency: 'USDT',
    protocol: 'TRC-20',
    walletAddress: 'TCZ7L5u4m18eWqB9o098yTxLq1058nKp99',
    status: 'completed',
    createdAt: '2026-02-18 16:00:00',
    reviewedAt: '2026-02-18 16:10:00',
    reviewedBy: 'sub_finance',
  },
  {
    id: 'wd_205',
    userId: 'user_l3_1',
    userUid: '849201',
    username: 'David_Pro',
    amount: 40.0,
    feePercent: 5,
    feeAmount: 2.0,
    netAmount: 38.0,
    currency: 'USDT',
    protocol: 'TRC-20',
    walletAddress: 'TQ18mn9kLaZ758410294871029384756',
    status: 'completed',
    createdAt: '2026-02-20 12:00:00',
    reviewedAt: '2026-02-20 12:15:00',
    reviewedBy: 'admin',
  },
];

bootstrapDatabase({
  seededMembers: SEEDED_MEMBERS,
  seededDeposits: SEEDED_DEPOSITS,
  seededWithdrawals: SEEDED_WITHDRAWALS,
});
console.log(`Local SQLite VPS Database initialized: ${DB_FILE_PATH}`);

// ==============================================================================
// 3. REAL-TIME CHAT & MONITORING WEBSOCKET INFRASTRUCTURE
// ==============================================================================

const chatClients = new Set();

const broadcastChatEvent = (payload, targetUserUid) => {
  const serialized = JSON.stringify(payload);
  chatClients.forEach((client) => {
    try {
      if (client.readyState !== 1) return;
      if (
        client.role === 'admin' ||
        (targetUserUid && String(client.userUid) === String(targetUserUid))
      ) {
        client.send(serialized);
      }
    } catch {}
  });
};

const monitorAdminClients = new Set();
const monitorUserSockets = new Map(); // userUid -> Set<WebSocket>
const ipGeoCache = new Map(); // ip -> { country, city, region, cachedAt }

const isPrivateOrLocalIp = (ip) => {
  if (!ip) return true;
  const clean = String(ip).trim();
  if (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80')
  ) {
    return true;
  }
  const m = clean.match(/^172\.(\d+)\./);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
};

const extractClientIp = (req) => {
  const fwd = req?.headers?.['x-forwarded-for'];
  let ip = '';
  if (typeof fwd === 'string' && fwd.trim()) {
    ip = fwd.split(',')[0].trim();
  } else if (Array.isArray(fwd) && fwd.length > 0) {
    ip = String(fwd[0]).split(',')[0].trim();
  } else if (typeof req?.headers?.['x-real-ip'] === 'string') {
    ip = req.headers['x-real-ip'].trim();
  } else if (req?.socket?.remoteAddress) {
    ip = String(req.socket.remoteAddress).trim();
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip || null;
};

const lookupIpGeo = async (ip) => {
  if (!ip || isPrivateOrLocalIp(ip)) return null;
  const cached = ipGeoCache.get(ip);
  if (cached && Date.now() - cached.cachedAt < 24 * 60 * 60 * 1000) {
    return cached;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    if (data && data.success !== false && (data.country || data.city)) {
      const geo = {
        country: data.country || null,
        city: data.city || null,
        region: data.region || null,
        cachedAt: Date.now(),
      };
      ipGeoCache.set(ip, geo);
      return geo;
    }
  } catch {
    // Non-blocking lookup
  }
  return null;
};

const buildNormalizedMonitoringRecord = (uid, base = {}, userMap = null) => {
  const cleanUid = String(uid);
  const userObj = userMap ? userMap.get(cleanUid) : findUserByIdentifier({ uid: cleanUid });
  const sockets = monitorUserSockets.get(cleanUid);
  const isOnline = Boolean(sockets && sockets.size > 0);
  return {
    userUid: cleanUid,
    username: base.username || userObj?.username || `User_${cleanUid}`,
    isOnline,
    lastActiveAt: base.lastActiveAt || null,
    lastLoginAt: base.lastLoginAt || null,
    lastIp: base.lastIp || null,
    locationCountry: base.locationCountry || null,
    locationCity: base.locationCity || null,
    locationRegion: base.locationRegion || null,
    lastCopiedTrc20At: base.lastCopiedTrc20At || null,
    lastCopiedTrc20Address: base.lastCopiedTrc20Address || null,
    copyCount: typeof base.copyCount === 'number' ? base.copyCount : 0,
    activePlatform: base.activePlatform || null,
  };
};

const broadcastMonitorEvent = (payload) => {
  const serialized = JSON.stringify(payload);
  monitorAdminClients.forEach((client) => {
    try {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    } catch {}
  });
};

const upsertMonitoringRecord = (uid, patch = {}) => {
  const saved = upsertMonitoringRow(uid, patch);
  if (!saved) return null;
  const normalized = buildNormalizedMonitoringRecord(saved.userUid, saved);
  broadcastMonitorEvent({ type: 'monitor:update', record: normalized });
  return normalized;
};

const getMergedMonitoringRecords = () => {
  const users = getAllUsers();
  const userMap = new Map(users.map((u) => [String(u.uid), u]));
  const map = new Map();

  users.forEach((u) => {
    if (u?.uid) {
      map.set(
        String(u.uid),
        buildNormalizedMonitoringRecord(u.uid, { username: u.username }, userMap)
      );
    }
  });

  getAllMonitoringRecords().forEach((m) => {
    if (m?.userUid) {
      const uid = String(m.userUid);
      const prev = map.get(uid) || {};
      map.set(uid, buildNormalizedMonitoringRecord(uid, { ...prev, ...m }, userMap));
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return String(b.lastActiveAt || '').localeCompare(String(a.lastActiveAt || ''));
  });
};

// ==============================================================================
// 4. REST API ROUTES
// ==============================================================================

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend server is running',
    database: {
      connected: true,
      engine: 'sqlite',
      state: 'connected',
      path: './data/worldexaglobal.db',
    },
  });
});

/**
 * POST /api/auth/register
 * Register a new user with strict invite code validation, 6-digit numeric UID, and local SQLite persistence
 */
app.post('/api/auth/register', (req, res) => {
  try {
    const { username, password, inviteCode } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ success: false, message: 'Username is required.' });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ success: false, message: 'Password must be at least 4 characters.' });
    }
    if (!inviteCode || !inviteCode.trim()) {
      return res.status(400).json({ success: false, message: 'Invitation code is required to register.' });
    }

    const cleanUser = username.trim();
    const cleanCode = inviteCode.trim().toUpperCase();

    const existingUser = findUserByIdentifier({ username: cleanUser });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'This username is already taken.' });
    }

    const SYSTEM_CODES = ['SYS888', 'SYS100', 'TRADEVIP', 'ALPHA99', 'VELORA888'];
    const isSystemCode = SYSTEM_CODES.includes(cleanCode);

    let matchingMember = null;
    if (!isSystemCode) {
      matchingMember = findMemberByInviteOrIdentity(cleanCode);
    }

    const isSixDigitUserCode = /^\d{6}$/.test(cleanCode);

    if (!isSystemCode && !matchingMember && !isSixDigitUserCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Invitation Code. Please enter an active referral code provided by an admin or existing member.',
      });
    }

    const canonicalReferredBy = matchingMember ? (matchingMember.inviteCode || matchingMember.uid) : cleanCode;

    let uidCandidate = req.body.uid
      ? String(req.body.uid).trim()
      : Math.floor(100000 + Math.random() * 900000).toString();
    const existingUids = new Set(getAllUsers().map((u) => String(u.uid)));
    while (existingUids.has(uidCandidate)) {
      uidCandidate = Math.floor(100000 + Math.random() * 900000).toString();
    }

    const newCreatedUser = {
      id: req.body.id || ('user_' + Date.now()),
      uid: uidCandidate,
      username: cleanUser,
      password,
      withdrawalPassword: null,
      inviteCode: uidCandidate,
      referredBy: canonicalReferredBy,
      balance: 0.0,
      frozenBalance: 0,
      totalDeposit: 0.0,
      totalWithdrawal: 0.0,
      vipLevel: 0,
      status: 'active',
      avatarUrl: '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
      wallet: null,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      todayOrdersCount: 0,
      todayCompletedCount: 0,
      todayCommission: 0,
      yesterdayCommission: 0,
      lastActiveDate: new Date().toISOString().substring(0, 10),
      completedTasksCount: 0,
      currentCycleTasks: 0,
      cycleNumber: 1,
      cycleApprovedByAdmin: false,
      comboOrderStep: 14,
      isVipAccount: false,
      isLockedAccount: false,
      customCombos: [],
      workPermission: false,
      isDemoAccount: false,
      isAgentAccount: false,
    };

    const persisted = saveUser(newCreatedUser);

    return res.status(201).json({
      success: true,
      message: `Registration successful! Your UID is ${uidCandidate}`,
      user: persisted,
    });
  } catch (error) {
    console.error('Registration Error:', error);
    return res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
});

/**
 * GET /api/invites/validate/:code
 * Verify that an invitation code matches an active system code or member in SQLite
 */
app.get('/api/invites/validate/:code', (req, res) => {
  try {
    const rawCode = (req.params.code || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ valid: false, message: 'Invite code is required.' });
    }

    const SYSTEM_CODES = ['SYS888', 'SYS100', 'TRADEVIP', 'ALPHA99', 'VELORA888'];
    if (SYSTEM_CODES.includes(rawCode)) {
      return res.json({ valid: true, type: 'system', code: rawCode });
    }

    const member = findMemberByInviteOrIdentity(rawCode);
    if (member) {
      return res.json({
        valid: true,
        type: 'member',
        inviter: {
          username: member.username,
          uid: member.uid,
          inviteCode: member.inviteCode,
        },
      });
    }

    if (/^\d{6}$/.test(rawCode)) {
      return res.json({
        valid: true,
        type: 'member',
        code: rawCode,
      });
    }

    return res.status(404).json({
      valid: false,
      message: 'Invalid Invitation Code. Please enter an active referral code provided by an admin or existing member.',
    });
  } catch (error) {
    return res.status(500).json({ valid: false, message: 'Server error checking invite code.' });
  }
});

/**
 * GET /api/users
 * Returns list of all registered users from local SQLite database
 */
app.get('/api/users', (req, res) => {
  try {
    const safeUsers = getAllUsers().map((u) => {
      const effectiveToday = resolveEffectiveTodayCount(u);
      return {
        ...u,
        id: u.id || ('user_' + u.uid),
        wallet: normalizeWallet(u.wallet),
        withdrawalPassword: u.withdrawalPassword || null,
        totalDeposit: typeof u.totalDeposit === 'number' ? u.totalDeposit : (u.balance > 0 ? u.balance : 0),
        totalWithdrawal: typeof u.totalWithdrawal === 'number' ? u.totalWithdrawal : 0,
        todayOrdersCount: effectiveToday,
        todayCompletedCount: effectiveToday,
        todayCommission: typeof u.todayCommission === 'number' ? u.todayCommission : 0,
        yesterdayCommission: typeof u.yesterdayCommission === 'number' ? u.yesterdayCommission : 0,
        lastActiveDate: u.lastActiveDate || '',
        cycleNumber: typeof u.cycleNumber === 'number' && u.cycleNumber >= 1 ? u.cycleNumber : 1,
        currentCycleTasks: typeof u.currentCycleTasks === 'number' ? u.currentCycleTasks : 0,
        completedTasksCount: typeof u.completedTasksCount === 'number' ? u.completedTasksCount : 0,
        comboOrderStep: u.comboOrderStep || 14,
        isVipAccount: u.isVipAccount === true,
        isLockedAccount: u.isLockedAccount === true,
        customCombos: Array.isArray(u.customCombos) ? u.customCombos : [],
        workPermission: u.workPermission === true,
        cycleApprovedByAdmin: u.cycleApprovedByAdmin === true,
        isDemoAccount: u.isDemoAccount === true,
        isAgentAccount: u.isAgentAccount === true,
      };
    });

    return res.json({ success: true, users: safeUsers });
  } catch (err) {
    console.error('Error fetching users:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load users.' });
  }
});

/**
 * POST /api/users/sync
 * Sync users created on client into local SQLite database
 */
app.post('/api/users/sync', (req, res) => {
  try {
    const { users: clientUsers, user: clientUser } = req.body;
    const deletedUids = getDeletedUserUids();

    runTransaction(() => {
      if (clientUser && clientUser.uid && !deletedUids.has(String(clientUser.uid))) {
        const existing = findUserByIdentifier({ uid: clientUser.uid });
        saveUser(existing ? { ...existing, ...clientUser } : clientUser);
      }

      if (Array.isArray(clientUsers)) {
        clientUsers.forEach((cu) => {
          if (!cu || !cu.uid || !cu.username) return;
          if (deletedUids.has(String(cu.uid))) return;
          const existing = findUserByIdentifier({ uid: cu.uid });
          saveUser(existing ? { ...existing, ...cu } : cu);
        });
      }
    });

    const safeUsers = getAllUsers();
    return res.json({ success: true, users: safeUsers });
  } catch (err) {
    console.error('User sync error:', err.message);
    return res.status(500).json({ success: false, message: 'Sync failed' });
  }
});

/**
 * POST /api/users/update
 * Update user fields in local SQLite database
 */
app.post('/api/users/update', (req, res) => {
  try {
    const { uid, id, updates } = req.body;
    if (!uid && !id) {
      return res.status(400).json({ success: false, message: 'UID or ID is required.' });
    }

    const existingTarget = findUserByIdentifier({ uid, id });
    const nextUpdates = { ...(updates || {}) };
    if (
      existingTarget &&
      !existingTarget.isVipAccount &&
      nextUpdates.isVipAccount === true &&
      nextUpdates.taxPaid === undefined
    ) {
      nextUpdates.taxPaid = false;
    }

    const updated = updateUserFields({ uid, id }, nextUpdates);
    return res.json({
      success: true,
      user: updated ? { ...updated, wallet: normalizeWallet(updated.wallet) } : null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update user' });
  }
});

/**
 * Permanently delete a user account and related records from SQLite
 */
const handleDeleteUserRequest = (req, res) => {
  try {
    const paramId = req.params?.identifier ? String(req.params.identifier).trim() : '';
    const { uid, id, username } = req.body || {};
    const lookupUid = String(uid || paramId || '').trim();
    const lookupId = String(id || paramId || '').trim();
    const lookupUsername = String(username || '').trim();

    if (!lookupUid && !lookupId && !lookupUsername) {
      return res.status(400).json({ success: false, message: 'User identifier (uid, id, or username) is required.' });
    }

    const result = deleteUserCompletely({
      uid: lookupUid || undefined,
      id: lookupId || undefined,
      username: lookupUsername || undefined,
    });

    if (!result.deleted || !result.user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    const deletedUid = String(result.user.uid);
    if (monitorUserSockets.has(deletedUid)) {
      const sockets = monitorUserSockets.get(deletedUid);
      sockets.forEach((ws) => {
        try {
          ws.close();
        } catch {}
      });
      monitorUserSockets.delete(deletedUid);
    }

    return res.json({
      success: true,
      message: `User "${result.user.username}" (UID: ${result.user.uid}) permanently deleted.`,
      deletedUser: {
        id: result.user.id || ('user_' + result.user.uid),
        uid: String(result.user.uid),
        username: result.user.username,
      },
    });
  } catch (err) {
    console.error('Delete user error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete user: ' + err.message });
  }
};

app.post('/api/users/delete', handleDeleteUserRequest);
app.delete('/api/users/:identifier', handleDeleteUserRequest);

/**
 * POST /api/users/agent
 * Create an Agent account persisted in SQLite with its own invite code
 */
app.post('/api/users/agent', (req, res) => {
  try {
    const {
      username,
      password = '123456',
      inviteCode: requestedInviteCode,
      initialBalance = 0,
      workPermission = false,
    } = req.body || {};

    const cleanUser = String(username || '').trim();
    if (!cleanUser) {
      return res.status(400).json({ success: false, message: 'Agent username is required.' });
    }
    if (cleanUser.length < 3 || cleanUser.length > 48) {
      return res.status(400).json({ success: false, message: 'Agent username must be 3 to 48 characters.' });
    }

    const cleanPass = String(password || '123456').trim();
    if (cleanPass.length < 4) {
      return res.status(400).json({ success: false, message: 'Password must be at least 4 characters.' });
    }

    const existingUser = findUserByIdentifier({ username: cleanUser });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'This username is already taken.' });
    }

    const allUsers = getAllUsers();
    const existingUids = new Set(allUsers.map((u) => String(u.uid)));
    const existingInviteCodes = new Set(
      allUsers.map((u) => String(u.inviteCode || u.uid).trim().toUpperCase())
    );

    let uidCandidate = Math.floor(100000 + Math.random() * 900000).toString();
    while (existingUids.has(uidCandidate)) {
      uidCandidate = Math.floor(100000 + Math.random() * 900000).toString();
    }

    let finalInviteCode = String(requestedInviteCode || '').trim().toUpperCase();
    if (finalInviteCode) {
      if (!/^[A-Z0-9_-]{4,24}$/.test(finalInviteCode)) {
        return res.status(400).json({
          success: false,
          message: 'Invite code must be 4 to 24 alphanumeric characters (letters, numbers, _ or -).',
        });
      }
      if (existingInviteCodes.has(finalInviteCode)) {
        return res.status(400).json({
          success: false,
          message: `Invite code "${finalInviteCode}" is already in use. Please pick another.`,
        });
      }
    } else {
      finalInviteCode = `AG${uidCandidate}`;
      while (existingInviteCodes.has(finalInviteCode)) {
        finalInviteCode = `AG${Math.floor(100000 + Math.random() * 900000)}`;
      }
    }

    const balNum = Number(initialBalance);
    const cleanBalance = Number.isFinite(balNum) && balNum >= 0 ? Number(balNum.toFixed(4)) : 0;
    let vip = 0;
    if (cleanBalance >= 899) vip = 3;
    else if (cleanBalance >= 499) vip = 2;
    else if (cleanBalance >= 20) vip = 1;

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const agentUser = {
      id: 'user_agent_' + Date.now(),
      uid: uidCandidate,
      username: cleanUser,
      password: cleanPass,
      withdrawalPassword: null,
      inviteCode: finalInviteCode,
      referredBy: 'ADMIN_AGENT',
      balance: cleanBalance,
      frozenBalance: 0,
      totalDeposit: cleanBalance,
      totalWithdrawal: 0,
      vipLevel: vip,
      status: 'active',
      avatarUrl: '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
      wallet: null,
      createdAt: nowStr,
      todayOrdersCount: 0,
      todayCompletedCount: 0,
      todayCommission: 0,
      yesterdayCommission: 0,
      lastActiveDate: new Date().toISOString().substring(0, 10),
      completedTasksCount: 0,
      currentCycleTasks: 0,
      cycleNumber: 1,
      cycleApprovedByAdmin: Boolean(workPermission),
      comboOrderStep: 14,
      isVipAccount: false,
      isLockedAccount: false,
      customCombos: [],
      workPermission: Boolean(workPermission),
      isDemoAccount: false,
      isAgentAccount: true,
    };

    const persisted = saveUser(agentUser);
    return res.status(201).json({
      success: true,
      message: `Agent account "${cleanUser}" created with invite code ${finalInviteCode}!`,
      user: persisted ? { ...persisted, wallet: normalizeWallet(persisted.wallet) } : persisted,
    });
  } catch (error) {
    console.error('Create agent account error:', error);
    return res.status(500).json({ success: false, message: 'Server error creating agent account.' });
  }
});

/**
 * POST /api/users/demo
 * Create a Demo account persisted in SQLite with separate Login Password and Withdrawal Password
 */
app.post('/api/users/demo', (req, res) => {
  try {
    const {
      username,
      password = '123456',
      withdrawalPassword = '654321',
      initialBalance = 300,
      demoWalletAddress,
      workPermission = false,
    } = req.body || {};

    const cleanUser = String(username || '').trim();
    if (!cleanUser) {
      return res.status(400).json({ success: false, message: 'Demo username is required.' });
    }
    if (cleanUser.length < 2 || cleanUser.length > 48) {
      return res.status(400).json({ success: false, message: 'Demo username must be 2 to 48 characters.' });
    }

    const cleanLoginPass = String(password || '123456').trim();
    if (cleanLoginPass.length < 4) {
      return res.status(400).json({ success: false, message: 'Initial login password must be at least 4 characters.' });
    }

    const cleanWithdrawalPass = String(withdrawalPassword || '654321').trim();
    if (!/^\d{6}$/.test(cleanWithdrawalPass)) {
      return res.status(400).json({
        success: false,
        message: 'Initial withdrawal password must be exactly 6 numeric digits.',
      });
    }

    const existingUser = findUserByIdentifier({ username: cleanUser });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'This username is already taken. Please choose another.' });
    }

    const allUsers = getAllUsers();
    const existingUids = new Set(allUsers.map((u) => String(u.uid)));
    let uidCandidate = Math.floor(100000 + Math.random() * 900000).toString();
    while (existingUids.has(uidCandidate)) {
      uidCandidate = Math.floor(100000 + Math.random() * 900000).toString();
    }

    const balNum = Number(initialBalance);
    const cleanBalance = Number.isFinite(balNum) && balNum >= 0 ? Number(balNum.toFixed(4)) : 300;
    let vip = 1;
    if (cleanBalance >= 899) vip = 3;
    else if (cleanBalance >= 499) vip = 2;

    const walletAddr = String(demoWalletAddress || 'TJ9r7z8X4kL1mN3pQ6vW9yB2aC5dE8fG1h').trim();
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const demoUser = {
      id: 'user_demo_' + Date.now(),
      uid: uidCandidate,
      username: cleanUser,
      password: cleanLoginPass,
      withdrawalPassword: cleanWithdrawalPass,
      inviteCode: uidCandidate,
      referredBy: 'ADMIN_DEMO',
      balance: cleanBalance,
      frozenBalance: 0,
      totalDeposit: cleanBalance,
      totalWithdrawal: 0,
      vipLevel: vip,
      status: 'active',
      isDemoAccount: true,
      isAgentAccount: false,
      workPermission: Boolean(workPermission),
      demoWalletAddress: walletAddr,
      wallet: {
        walletName: 'TRC-20 Demo Wallet',
        protocol: 'TRC-20',
        walletAddress: walletAddr,
        accountName: cleanUser,
        boundAt: nowStr,
      },
      avatarUrl: '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
      createdAt: nowStr,
      todayOrdersCount: 0,
      todayCompletedCount: 0,
      todayCommission: 0,
      yesterdayCommission: 0,
      lastActiveDate: new Date().toISOString().substring(0, 10),
      completedTasksCount: 0,
      currentCycleTasks: 0,
      cycleNumber: 1,
      cycleApprovedByAdmin: Boolean(workPermission),
      comboOrderStep: 9,
      isVipAccount: false,
      isLockedAccount: false,
      customCombos: [],
    };

    const persisted = saveUser(demoUser);
    return res.status(201).json({
      success: true,
      message: `Demo Account "${cleanUser}" (UID: ${uidCandidate}) created successfully!`,
      user: persisted
        ? {
            ...persisted,
            demoWalletAddress: walletAddr,
            wallet: normalizeWallet(persisted.wallet),
          }
        : demoUser,
    });
  } catch (error) {
    console.error('Create demo account error:', error);
    return res.status(500).json({ success: false, message: 'Server error creating demo account.' });
  }
});

/**
 * GET /api/agents/:uid/details
 * Returns an Agent account plus all customer accounts registered with its invite code & deposit details
 */
app.get('/api/agents/:uid/details', (req, res) => {
  try {
    const cleanUid = String(req.params?.uid || '').trim();
    if (!cleanUid) {
      return res.status(400).json({ success: false, message: 'Agent UID is required.' });
    }

    const agent = findUserByIdentifier({ uid: cleanUid, id: cleanUid });
    if (!agent) {
      return res.status(404).json({ success: false, message: 'Agent account not found.' });
    }

    const matchKeys = new Set(
      [agent.inviteCode, agent.uid, agent.username]
        .filter(Boolean)
        .map((v) => String(v).trim().toUpperCase())
    );

    const allUsers = getAllUsers();
    const allDeposits = getAllDeposits();

    const referredCustomers = allUsers.filter((u) => {
      if (String(u.uid) === String(agent.uid)) return false;
      const ref = String(u.referredBy || '').trim().toUpperCase();
      return Boolean(ref && matchKeys.has(ref));
    });

    const customers = referredCustomers
      .map((cust) => {
        const custUid = String(cust.uid);
        const custId = String(cust.id || '');
        const custNameLower = String(cust.username || '').trim().toLowerCase();

        const custDeposits = allDeposits.filter((d) => {
          const dUid = String(d.userUid || '');
          const dId = String(d.userId || '');
          const dName = String(d.username || '').trim().toLowerCase();
          return (
            (dUid && dUid === custUid) ||
            (dId && (dId === custId || dId === custUid)) ||
            (custNameLower && dName === custNameLower)
          );
        });

        const approvedDeposits = custDeposits.filter((d) => d.status === 'approved');
        const pendingDeposits = custDeposits.filter((d) => d.status === 'pending');

        const approvedDepositTotal = Number(
          approvedDeposits.reduce((sum, d) => sum + Number(d.amount || 0), 0).toFixed(4)
        );
        const pendingDepositTotal = Number(
          pendingDeposits.reduce((sum, d) => sum + Number(d.amount || 0), 0).toFixed(4)
        );
        const effectiveTotalDeposit = Number(
          Math.max(Number(cust.totalDeposit || 0), approvedDepositTotal).toFixed(4)
        );

        return {
          id: cust.id || `user_${cust.uid}`,
          uid: custUid,
          username: cust.username,
          status: cust.status || 'active',
          balance: Number(cust.balance || 0),
          frozenBalance: Number(cust.frozenBalance || 0),
          totalDeposit: effectiveTotalDeposit,
          approvedDepositTotal,
          approvedDepositCount: approvedDeposits.length,
          pendingDepositTotal,
          pendingDepositCount: pendingDeposits.length,
          totalWithdrawal: Number(cust.totalWithdrawal || 0),
          vipLevel: Number(cust.vipLevel || 0),
          isVipAccount: cust.isVipAccount === true,
          workPermission: cust.workPermission === true,
          currentCycleTasks: Number(cust.currentCycleTasks || 0),
          cycleNumber: Number(cust.cycleNumber || 1),
          walletAddress: normalizeWallet(cust.wallet)?.walletAddress || null,
          createdAt: cust.createdAt || '',
          deposits: custDeposits,
        };
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const summary = {
      totalReferredAccounts: customers.length,
      activeAccounts: customers.filter((c) => c.status === 'active').length,
      frozenAccounts: customers.filter((c) => c.status !== 'active').length,
      totalDepositedAcrossAll: Number(
        customers.reduce((sum, c) => sum + Number(c.totalDeposit || 0), 0).toFixed(4)
      ),
      totalApprovedDeposits: Number(
        customers.reduce((sum, c) => sum + Number(c.approvedDepositTotal || 0), 0).toFixed(4)
      ),
      totalCurrentBalance: Number(
        customers.reduce((sum, c) => sum + Number(c.balance || 0), 0).toFixed(4)
      ),
      totalWithdrawals: Number(
        customers.reduce((sum, c) => sum + Number(c.totalWithdrawal || 0), 0).toFixed(4)
      ),
    };

    return res.json({
      success: true,
      agent: { ...agent, wallet: normalizeWallet(agent.wallet) },
      summary,
      customers,
    });
  } catch (err) {
    console.error('Agent details error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load agent referral details.' });
  }
});

/**
 * GET /api/customer-notices
 * Fetch admin-to-customer messages & events (optionally filtered by userUid / userId and unreadOnly=1)
 */
app.get('/api/customer-notices', (req, res) => {
  try {
    const userUid = req.query?.userUid ? String(req.query.userUid).trim() : '';
    const userId = req.query?.userId ? String(req.query.userId).trim() : '';
    const unreadOnly = req.query?.unreadOnly === '1' || req.query?.unreadOnly === 'true';
    const notices = getCustomerNotices({
      userUid: userUid || undefined,
      userId: userId || undefined,
      unreadOnly,
    });
    return res.json({ success: true, notices });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load customer notices.' });
  }
});

/**
 * GET /api/customer-notices/:userUid
 * Fetch targeted messages & events for a specific customer UID or ID (supports ?unreadOnly=1)
 */
app.get('/api/customer-notices/:userUid', (req, res) => {
  try {
    const userUid = req.params?.userUid ? String(req.params.userUid).trim() : '';
    const userId = req.query?.userId ? String(req.query.userId).trim() : '';
    const unreadOnly = req.query?.unreadOnly === '1' || req.query?.unreadOnly === 'true';
    const notices = getCustomerNotices({
      userUid: userUid || undefined,
      userId: userId || undefined,
      unreadOnly,
    });
    return res.json({ success: true, notices });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load customer notices.' });
  }
});

/**
 * POST /api/customer-notices/send
 * Send an Admin message / event / inactivity reminder pop-up to selected individual customers
 */
app.post('/api/customer-notices/send', (req, res) => {
  try {
    const {
      targetUserUids,
      targetUserIds,
      targetUsers,
      title,
      message,
      eventType = 'message',
      senderAdmin = 'Admin',
    } = req.body || {};

    const rawTargets = Array.isArray(targetUserUids) && targetUserUids.length > 0
      ? targetUserUids
      : Array.isArray(targetUserIds)
      ? targetUserIds
      : [];

    if (rawTargets.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one individual customer account.',
      });
    }

    const cleanTitle = String(title || '').trim();
    const cleanMessage = String(message || '').trim();
    if (!cleanTitle || cleanTitle.length > 160) {
      return res.status(400).json({
        success: false,
        message: 'Title is required and must be 160 characters or fewer.',
      });
    }
    if (!cleanMessage || cleanMessage.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message content is required and must be 2000 characters or fewer.',
      });
    }

    const allowedTypes = new Set(['message', 'event', 'inactivity_reminder', 'notice']);
    const cleanType = allowedTypes.has(String(eventType)) ? String(eventType) : 'message';
    const cleanSender = String(senderAdmin || 'Admin').trim().slice(0, 64) || 'Admin';

    const uniqueUids = Array.from(
      new Set(rawTargets.map((u) => String(u || '').trim()).filter(Boolean))
    );
    if (uniqueUids.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid customer UIDs provided.' });
    }

    const targetMetaByKey = new Map();
    if (Array.isArray(targetUsers)) {
      for (const item of targetUsers) {
        if (!item || typeof item !== 'object') continue;
        const itemUid = String(item.uid || '').trim();
        const itemId = String(item.id || '').trim();
        if (itemUid) targetMetaByKey.set(itemUid, item);
        if (itemId) targetMetaByKey.set(itemId, item);
      }
    }

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const created = runTransaction(() => {
      const results = [];
      const seenResolvedTargets = new Set();

      for (const rawTarget of uniqueUids) {
        const strippedTarget = rawTarget.startsWith('user_') && rawTarget.length > 5
          ? rawTarget.slice(5)
          : rawTarget;

        const target =
          findUserByIdentifier({ uid: rawTarget, id: rawTarget, username: rawTarget }) ||
          findUserByIdentifier({ uid: strippedTarget, id: strippedTarget });

        const meta = targetMetaByKey.get(rawTarget) || targetMetaByKey.get(strippedTarget);
        const resolvedUid = target
          ? String(target.uid)
          : meta?.uid
          ? String(meta.uid).trim()
          : strippedTarget || rawTarget;
        const resolvedUsername = target
          ? String(target.username || resolvedUid)
          : meta?.username
          ? String(meta.username).trim()
          : resolvedUid;

        if (!resolvedUid || seenResolvedTargets.has(resolvedUid)) continue;
        seenResolvedTargets.add(resolvedUid);

        const inserted = insertCustomerNotice({
          id: `ntc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${resolvedUid}`,
          targetUserUid: resolvedUid,
          targetUsername: resolvedUsername,
          senderAdmin: cleanSender,
          title: cleanTitle,
          message: cleanMessage,
          eventType: cleanType,
          isRead: false,
          createdAt: nowStr,
        });
        if (inserted) results.push(inserted);
      }
      return results;
    });

    if (created.length === 0) {
      return res.status(404).json({ success: false, message: 'No matching customer accounts found.' });
    }

    return res.status(201).json({
      success: true,
      count: created.length,
      notices: created,
      message: `Sent "${cleanTitle}" to ${created.length} customer account(s). It will appear as a pop-up when they open their account.`,
    });
  } catch (err) {
    console.error('Send customer notice error:', err);
    return res.status(500).json({ success: false, message: 'Failed to send customer notice.' });
  }
});

/**
 * POST /api/customer-notices/acknowledge & /api/customer-notices/read
 * Marks customer notice(s) as read/acknowledged in SQLite when user closes the pop-up
 */
const handleAcknowledgeNotices = (req, res) => {
  try {
    const { userUid, userId, noticeIds, noticeId } = req.body || {};
    const cleanUid = String(userUid || '').trim();
    const cleanUserId = String(userId || '').trim();
    const resolvedNoticeIds = Array.isArray(noticeIds)
      ? noticeIds
      : noticeId
      ? [String(noticeId)]
      : undefined;

    if (!cleanUid && !cleanUserId && (!resolvedNoticeIds || resolvedNoticeIds.length === 0)) {
      return res.status(400).json({ success: false, message: 'userUid or noticeIds is required.' });
    }
    const updatedCount = markCustomerNoticesRead({
      userUid: cleanUid || undefined,
      userId: cleanUserId || undefined,
      noticeIds: resolvedNoticeIds,
    });
    return res.json({ success: true, updatedCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to acknowledge notice.' });
  }
};

app.post('/api/customer-notices/acknowledge', handleAcknowledgeNotices);
app.post('/api/customer-notices/read', handleAcknowledgeNotices);

const handleAcknowledgeSingleNotice = (req, res) => {
  try {
    const id = String(req.params?.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, message: 'Notice ID is required.' });
    }
    const { userUid, userId } = req.body || {};
    const updatedCount = markCustomerNoticeReadById(id, {
      userUid: userUid ? String(userUid).trim() : undefined,
      userId: userId ? String(userId).trim() : undefined,
    });
    if (updatedCount === null) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }
    return res.json({ success: true, updatedCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to mark notice as read.' });
  }
};

app.post('/api/customer-notices/:id/acknowledge', handleAcknowledgeSingleNotice);
app.post('/api/customer-notices/:id/read', handleAcknowledgeSingleNotice);
app.patch('/api/customer-notices/:id/read', handleAcknowledgeSingleNotice);

/**
 * DELETE /api/customer-notices/:id
 * Remove a customer notice from the events list
 */
app.delete('/api/customer-notices/:id', (req, res) => {
  try {
    const id = String(req.params?.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, message: 'Notice ID is required.' });
    }
    const deleted = deleteCustomerNotice(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notice not found.' });
    }
    return res.json({ success: true, message: 'Event/message deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete notice.' });
  }
});

/**
 * GET /api/deposits
 * Returns list of all deposit vouchers from local SQLite database
 */
app.get('/api/deposits', (req, res) => {
  try {
    const depositsList = getAllDeposits();
    return res.json({ success: true, deposits: depositsList });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load deposits' });
  }
});

/**
 * POST /api/deposits/submit
 * Submit a new deposit voucher into local SQLite database
 */
app.post('/api/deposits/submit', (req, res) => {
  try {
    const { deposit } = req.body;
    if (!deposit || !deposit.id) {
      return res.status(400).json({ success: false, message: 'Deposit record is required.' });
    }

    const existing = getDepositById(deposit.id);
    const normalizedDeposit = {
      ...(existing || {}),
      ...deposit,
      id: String(deposit.id),
      userUid: String(deposit.userUid || ''),
      amount: Number(deposit.amount || 0),
      txid:
        deposit.txid && String(deposit.txid).trim().length > 0
          ? String(deposit.txid).trim()
          : 'tx_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36),
      status: deposit.status || 'pending',
      balanceCredited: deposit.status === 'approved' ? Boolean(deposit.balanceCredited) : false,
    };

    const saved = upsertDeposit(normalizedDeposit);
    return res.json({ success: true, deposit: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to submit deposit: ' + err.message });
  }
});

// In-flight lock set keyed strictly by unique depositId
const IN_FLIGHT_DEPOSIT_APPROVALS = new Set();

/**
 * POST /api/deposits/approve
 * Approves a deposit atomically in SQLite, marking deposit approved & incrementing user balance ONCE.
 */
app.post('/api/deposits/approve', (req, res) => {
  const { depositId, amount, userUid, userId, username, adminUsername, txid, depositAddress } = req.body || {};
  if (!depositId) {
    return res.status(400).json({ success: false, message: 'Deposit ID is required.' });
  }

  if (IN_FLIGHT_DEPOSIT_APPROVALS.has(depositId)) {
    return res.status(409).json({
      success: false,
      message: 'Deposit approval is currently in progress. Please wait.',
    });
  }

  IN_FLIGHT_DEPOSIT_APPROVALS.add(depositId);

  try {
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const reviewer = adminUsername || 'admin';

    const result = runTransaction(() => {
      const targetDeposit = getDepositById(depositId);
      const effectiveUserUid = String(userUid || targetDeposit?.userUid || '');
      const effectiveUserId = String(userId || targetDeposit?.userId || '');
      const effectiveUsername = username || targetDeposit?.username || '';

      if (targetDeposit && targetDeposit.status === 'approved') {
        const existingUser = findUserByIdentifier({
          uid: effectiveUserUid,
          id: effectiveUserId,
          username: effectiveUsername,
        });
        return {
          httpStatus: 200,
          body: {
            success: true,
            alreadyApproved: true,
            message: `Deposit ${depositId} has already been approved. Balance was not incremented again.`,
            deposit: targetDeposit,
            user: existingUser,
          },
        };
      }

      if (targetDeposit && targetDeposit.status === 'rejected') {
        return {
          httpStatus: 400,
          body: {
            success: false,
            message: `Deposit ${depositId} was already rejected.`,
          },
        };
      }

      const parsedAmount = Number(Number(amount ?? targetDeposit?.amount ?? 0).toFixed(4));
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return {
          httpStatus: 400,
          body: {
            success: false,
            message: 'Valid positive deposit amount is required.',
          },
        };
      }

      const targetUser = findUserByIdentifier({
        uid: effectiveUserUid,
        id: effectiveUserId,
        username: effectiveUsername,
      });

      if (!targetUser) {
        return {
          httpStatus: 404,
          body: {
            success: false,
            message: 'Target user not found. Deposit remains pending and was not approved.',
          },
        };
      }

      const savedDeposit = upsertDeposit({
        ...(targetDeposit || {}),
        id: depositId,
        userId: targetUser.id || effectiveUserId || '',
        userUid: String(targetUser.uid),
        username: targetUser.username || effectiveUsername,
        amount: parsedAmount,
        currency: targetDeposit?.currency || 'USDT',
        protocol: targetDeposit?.protocol || 'TRC-20',
        depositAddress: depositAddress || targetDeposit?.depositAddress || '',
        txid: txid || targetDeposit?.txid || ('tx_approved_' + Date.now()),
        status: 'approved',
        balanceCredited: true,
        creditedAt: nowStr,
        createdAt: targetDeposit?.createdAt || nowStr,
        reviewedAt: nowStr,
        reviewedBy: reviewer,
      });

      const newBal = Number((Number(targetUser.balance || 0) + parsedAmount).toFixed(4));
      const newTotalDep = Number((Number(targetUser.totalDeposit || 0) + parsedAmount).toFixed(4));

      let vip = targetUser.vipLevel || 0;
      if (newBal >= 899) vip = Math.max(vip, 3);
      else if (newBal >= 499) vip = Math.max(vip, 2);
      else if (newBal >= 20) vip = Math.max(vip, 1);

      // STRICT DECOUPLING: Deposit approval ONLY credits balance/totalDeposit/vipLevel.
      const updatedUser = updateUserFields(
        { uid: targetUser.uid },
        {
          balance: newBal,
          totalDeposit: newTotalDep,
          vipLevel: vip,
          workPermission: targetUser.workPermission === true,
          cycleApprovedByAdmin: targetUser.cycleApprovedByAdmin === true,
        }
      );

      return {
        httpStatus: 200,
        body: {
          success: true,
          alreadyApproved: false,
          message: `Deposit of ${parsedAmount} USDT approved and balance credited!`,
          deposit: savedDeposit,
          user: updatedUser,
        },
      };
    });

    return res.status(result.httpStatus).json(result.body);
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to approve deposit: ' + err.message });
  } finally {
    IN_FLIGHT_DEPOSIT_APPROVALS.delete(depositId);
  }
});

/**
 * POST /api/admin/recalculate-balance
 * Recalculates balance from unique approved deposits + commissions - withdrawals
 */
app.post('/api/admin/recalculate-balance', (req, res) => {
  try {
    const {
      userUid,
      userId,
      username,
      baseBalance = 0,
      earnedCommissions: clientEarnedCommissions,
      totalWithdrawals: clientTotalWithdrawals,
    } = req.body || {};

    if (!userUid && !userId && !username) {
      return res.status(400).json({ success: false, message: 'User identifier (UID, ID, or username) is required.' });
    }

    const norm = (s) => (s ? String(s).trim().toLowerCase() : '');
    const u = findUserByIdentifier({ uid: userUid, id: userId, username });

    if (!u) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const uidStr = String(u.uid);
    const unameLower = norm(u.username);
    const uId = u.id;

    // Deduplicate approved deposits strictly by deposit id
    const approvedDepMap = new Map();
    getAllDeposits().forEach((d) => {
      if (
        d.status === 'approved' &&
        (String(d.userUid) === uidStr || d.userId === uId || norm(d.username) === unameLower)
      ) {
        approvedDepMap.set(String(d.id), d);
      }
    });

    const userApprovedDeposits = Array.from(approvedDepMap.values());
    const totalApprovedDeposits = Number(
      userApprovedDeposits.reduce((sum, d) => sum + Number(d.amount || 0), 0).toFixed(4)
    );

    // Sum earned commissions from completed orders & persisted counters
    const completedOrderMap = new Map();
    getOrders().forEach((o) => {
      if (
        o.status === 'completed' &&
        (String(o.userUid) === uidStr || o.userId === uId || norm(o.username) === unameLower)
      ) {
        const key = String(o.orderNo || o.orderId || '');
        if (key) completedOrderMap.set(key, Number(o.commission || 0));
      }
    });

    const ordersCommSum = Number(
      Array.from(completedOrderMap.values())
        .reduce((sum, c) => sum + c, 0)
        .toFixed(4)
    );
    const persistedCommSum = Number(
      ((Number(u.todayCommission || 0) || 0) + (Number(u.yesterdayCommission || 0) || 0)).toFixed(4)
    );
    const clientComm =
      typeof clientEarnedCommissions === 'number' && !isNaN(clientEarnedCommissions)
        ? Number(Math.max(0, clientEarnedCommissions).toFixed(4))
        : 0;
    const earnedCommissions = Number(Math.max(ordersCommSum, persistedCommSum, clientComm).toFixed(4));

    const dbWithdrawals = getWithdrawalsForUser({ uid: uidStr, id: uId, username: u.username });
    const dbWithdrawalsSum = Number(
      dbWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0).toFixed(4)
    );
    const clientWd =
      typeof clientTotalWithdrawals === 'number' && !isNaN(clientTotalWithdrawals)
        ? Number(Math.max(0, clientTotalWithdrawals).toFixed(4))
        : 0;
    const totalWithdrawals = Number(
      Math.max(dbWithdrawalsSum, clientWd, Number(u.totalWithdrawal || 0)).toFixed(4)
    );

    const exactBalance = Number(
      Math.max(0, Number(baseBalance || 0) + totalApprovedDeposits + earnedCommissions - totalWithdrawals).toFixed(4)
    );
    const exactTotalDeposit = totalApprovedDeposits;

    let vip = u.vipLevel || 0;
    if (exactBalance >= 899) vip = Math.max(vip, 3);
    else if (exactBalance >= 499) vip = Math.max(vip, 2);
    else if (exactBalance >= 20) vip = Math.max(vip, 1);

    const updatedRecord = updateUserFields(
      { uid: uidStr },
      {
        balance: exactBalance,
        totalDeposit: exactTotalDeposit,
        totalWithdrawal: totalWithdrawals,
        vipLevel: vip,
        workPermission: u.workPermission === true,
        cycleApprovedByAdmin: u.cycleApprovedByAdmin === true,
      }
    );

    return res.json({
      success: true,
      message: `User ${u.username}'s balance recalculated accurately: ${exactBalance.toFixed(2)} USDT (${userApprovedDeposits.length} approved deposits: ${exactTotalDeposit.toFixed(2)} + commissions: ${earnedCommissions.toFixed(2)} - withdrawals: ${totalWithdrawals.toFixed(2)}).`,
      user: updatedRecord,
      calculated: {
        approvedDepositsCount: userApprovedDeposits.length,
        totalApprovedDeposits: exactTotalDeposit,
        earnedCommissions,
        totalWithdrawals,
        correctedBalance: exactBalance,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to recalculate balance: ' + err.message });
  }
});

/**
 * POST /api/admin/adjust-balance
 * Explicitly sets or adjusts a user's balance atomically in SQLite (single-application)
 */
app.post('/api/admin/adjust-balance', (req, res) => {
  try {
    const { userUid, userId, username, newBalance, mode = 'set', amount = 0 } = req.body || {};
    if (!userUid && !userId && !username) {
      return res.status(400).json({ success: false, message: 'User identifier is required.' });
    }

    const cleanMode = String(mode || 'set').trim().toLowerCase();
    if (!['credit', 'debit', 'set'].includes(cleanMode)) {
      return res.status(400).json({ success: false, message: 'Invalid balance adjustment mode.' });
    }

    const numAmount = Number(amount);
    const rawSetTarget = typeof newBalance === 'number' ? newBalance : Number(newBalance ?? amount);

    if (cleanMode === 'set') {
      if (!Number.isFinite(rawSetTarget) || rawSetTarget < 0) {
        return res.status(400).json({ success: false, message: 'Please enter a valid non-negative balance.' });
      }
    } else {
      if (!Number.isFinite(numAmount) || numAmount <= 0) {
        return res.status(400).json({ success: false, message: 'Please enter a valid positive adjustment amount.' });
      }
    }

    const txResult = runTransaction(() => {
      const u = findUserByIdentifier({ uid: userUid, id: userId, username });
      if (!u) {
        return { httpStatus: 404, body: { success: false, message: 'User not found.' } };
      }

      const currentBal = Number(u.balance || 0);
      let finalBal = currentBal;

      if (cleanMode === 'set') {
        finalBal = Number(Math.max(0, rawSetTarget).toFixed(4));
      } else if (cleanMode === 'credit') {
        finalBal = Number((currentBal + numAmount).toFixed(4));
      } else if (cleanMode === 'debit') {
        if (currentBal + 0.0001 < numAmount) {
          return {
            httpStatus: 400,
            body: { success: false, message: 'User balance is insufficient for this debit.' },
          };
        }
        finalBal = Number(Math.max(0, currentBal - numAmount).toFixed(4));
      }

      let vip = u.vipLevel || 0;
      if (finalBal >= 899) vip = Math.max(vip, 3);
      else if (finalBal >= 499) vip = Math.max(vip, 2);
      else if (finalBal >= 20) vip = Math.max(vip, 1);

      const updated = updateUserFields({ uid: u.uid }, { balance: finalBal, vipLevel: vip });
      return {
        httpStatus: 200,
        body: {
          success: true,
          message: `User ${u.username} balance updated to ${finalBal.toFixed(2)} USDT`,
          user: updated,
        },
      };
    });

    return res.status(txResult.httpStatus).json(txResult.body);
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to adjust balance: ' + err.message });
  }
});

/**
 * POST /api/deposits/reject
 * Reject a deposit voucher
 */
app.post('/api/deposits/reject', (req, res) => {
  try {
    const { depositId, reason, adminUsername } = req.body;
    if (!depositId) {
      return res.status(400).json({ success: false, message: 'Deposit ID is required.' });
    }

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const reviewer = adminUsername || 'admin';
    const rejectReason = reason || 'Invalid transaction hash';

    const existing = getDepositById(depositId);
    let targetDeposit = null;
    if (existing) {
      targetDeposit = upsertDeposit({
        ...existing,
        status: 'rejected',
        rejectionReason: rejectReason,
        reviewedAt: nowStr,
        reviewedBy: reviewer,
      });
    }

    return res.json({
      success: true,
      message: 'Deposit voucher rejected.',
      deposit: targetDeposit,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to reject deposit: ' + err.message });
  }
});

/**
 * POST /api/orders/grab
 * Persists a newly grabbed incomplete order into local SQLite database
 */
app.post('/api/orders/grab', (req, res) => {
  try {
    const { order, userUid, username } = req.body;
    if (!order || !order.orderNo) {
      return res.status(400).json({ success: false, message: 'Order payload with orderNo is required.' });
    }

    const uidStr = String(userUid || order.userUid || '');
    const u = findUserByIdentifier({ uid: uidStr, id: order.userId });

    const existing = findOrderByIdOrNo({ orderNo: order.orderNo, orderId: order.id || order.orderId });
    if (existing && existing.status === 'completed') {
      return res.json({ success: true, order: existing });
    }

    const record = {
      ...order,
      orderId: order.id || order.orderId || ('ord_' + Date.now()),
      orderNo: String(order.orderNo),
      userUid: uidStr || (u ? String(u.uid) : ''),
      userId: order.userId || (u ? u.id : ''),
      username: username || (u ? u.username : ''),
      taskNumber: Number(order.comboStepNumber || (u ? (u.currentCycleTasks || 0) + 1 : 1)),
      cycleNumber: u?.cycleNumber || 1,
      status: 'incomplete',
    };

    const saved = upsertOrder(record);
    return res.json({ success: true, order: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to persist grabbed order: ' + err.message });
  }
});

/**
 * POST /api/orders/submit
 * Atomically submits an order, credits commission to balance ONCE, and saves state in SQLite
 */
app.post('/api/orders/submit', (req, res) => {
  try {
    const {
      orderId,
      orderNo,
      userUid,
      userId,
      username,
      commission,
      orderAmount = 0,
      platform = 'Amazon',
      vipTier = 'VIP 1',
      productTitle = 'Matched Retail Order',
      isComboOrder = false,
      comboStepNumber = 0,
    } = req.body;

    if (!orderId && !orderNo) {
      return res.status(400).json({ success: false, message: 'Order identifier (orderId or orderNo) is required.' });
    }

    const outcome = runTransaction(() => {
      const alreadySubmittedRecord = findOrderByIdOrNo({ orderId, orderNo });
      if (alreadySubmittedRecord && alreadySubmittedRecord.status === 'completed') {
        const uExisting = findUserByIdentifier({ uid: userUid, id: userId, username });
        return {
          httpStatus: 200,
          body: {
            success: true,
            alreadySubmitted: true,
            message: 'Order has already been submitted and credited.',
            orderRecord: alreadySubmittedRecord,
            user: uExisting,
          },
        };
      }

      const u = findUserByIdentifier({ uid: userUid, id: userId, username });
      if (!u) {
        return { httpStatus: 404, body: { success: false, message: 'User not found.' } };
      }

      if (u.workPermission !== true) {
        return {
          httpStatus: 403,
          body: {
            success: false,
            isPermissionLocked: true,
            message: 'Work Permission Required: Your account is pending Admin approval before submitting orders.',
          },
        };
      }
      if ((u.currentCycleTasks || 0) >= 25 || !u.cycleApprovedByAdmin) {
        return {
          httpStatus: 403,
          body: {
            success: false,
            isCycleLocked: true,
            message: '25-Task Cycle Completed: Task-grabbing permission is locked until an Admin approves your next cycle.',
          },
        };
      }

      const comm = Number(Number(commission || 0).toFixed(4));
      if (isNaN(comm) || comm < 0) {
        return { httpStatus: 400, body: { success: false, message: 'Invalid commission amount.' } };
      }

      const today = new Date().toISOString().substring(0, 10);
      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
      const isNewDay = u.lastActiveDate && u.lastActiveDate !== today;
      const currentTodayComm = isNewDay ? 0 : (u.todayCommission ?? 0);
      const yestComm = isNewDay ? (u.todayCommission ?? 0) : (u.yesterdayCommission ?? 0);

      const nextCompletedLifetime = (u.completedTasksCount || 0) + 1;
      const nextCycleTasks = (u.currentCycleTasks || 0) + 1;
      const isCycleNowFinished = nextCycleTasks >= 25;
      const nextTodayTimes = Math.max((u.todayOrdersCount ?? 0) + 1, nextCycleTasks);

      const balanceBefore = Number(u.balance || 0);
      let newBalance = Number((balanceBefore + comm).toFixed(4));

      const isCycle2Small =
        (u.cycleNumber || 1) === 2 &&
        (u.cycleStartBalance === undefined || (u.cycleStartBalance >= 25 && u.cycleStartBalance <= 45)) &&
        balanceBefore < 450 &&
        !(u.customCombos && u.customCombos.length > 0);

      if (u.isDemoAccount) {
        newBalance = isCycleNowFinished
          ? Number(Math.min(2680, Math.max(2320, newBalance)).toFixed(4))
          : Number(Math.min(2650, newBalance).toFixed(4));
      } else if (isCycle2Small) {
        newBalance = isCycleNowFinished
          ? Number(Math.min(348, Math.max(322, newBalance)).toFixed(4))
          : Number(Math.min(340, newBalance).toFixed(4));
      }

      let vip = u.vipLevel || 0;
      if (newBalance >= 899) vip = Math.max(vip, 3);
      else if (newBalance >= 499) vip = Math.max(vip, 2);
      else if (newBalance >= 20) vip = Math.max(vip, 1);

      const updatedUser = updateUserFields(
        { uid: u.uid },
        {
          balance: newBalance,
          vipLevel: vip,
          todayOrdersCount: nextTodayTimes,
          todayCompletedCount: nextTodayTimes,
          todayCommission: Number((currentTodayComm + comm).toFixed(4)),
          yesterdayCommission: yestComm,
          lastActiveDate: today,
          completedTasksCount: nextCompletedLifetime,
          currentCycleTasks: nextCycleTasks,
          cycleApprovedByAdmin: !isCycleNowFinished,
          workPermission: isCycleNowFinished ? false : true,
        }
      );

      const orderRecord = upsertOrder({
        orderId: orderId || ('ord_' + Date.now()),
        orderNo: String(orderNo || ('ORD' + Date.now())),
        userUid: String(u.uid),
        userId: u.id || ('user_' + u.uid),
        username: u.username,
        platform,
        vipTier,
        productTitle,
        orderAmount: Number(orderAmount || 0),
        commission: comm,
        expectedIncome: Number((Number(orderAmount || 0) + comm).toFixed(4)),
        isComboOrder: !!isComboOrder,
        comboStepNumber: comboStepNumber || 0,
        balanceBefore,
        balanceAfter: newBalance,
        taskNumber: nextCycleTasks,
        cycleNumber: u.cycleNumber || 1,
        status: 'completed',
        completedAt: nowStr,
      });

      return {
        httpStatus: 200,
        body: {
          success: true,
          alreadySubmitted: false,
          commission: comm,
          newBalance,
          isCycleNowFinished,
          message: `Order submitted! Commission +${comm.toFixed(4)} USDT credited to balance.`,
          orderRecord,
          user: {
            ...updatedUser,
            todayOrdersCount: nextTodayTimes,
            todayCompletedCount: nextTodayTimes,
            workPermission: updatedUser.workPermission === true,
            cycleApprovedByAdmin: updatedUser.cycleApprovedByAdmin === true,
          },
        },
      };
    });

    return res.status(outcome.httpStatus).json(outcome.body);
  } catch (err) {
    console.error('Order submit error:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit order: ' + err.message });
  }
});

/**
 * GET /api/orders
 * Returns persisted incomplete & completed orders from local SQLite database
 */
app.get('/api/orders', (req, res) => {
  try {
    const { userUid } = req.query;
    const list = getOrders(userUid ? String(userUid) : null);
    return res.json({ success: true, orders: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch orders' });
  }
});

/**
 * GET /api/invites
 * Returns all active system and user referral invite codes
 */
app.get('/api/invites', (req, res) => {
  try {
    const SYSTEM_CODES = [
      { id: 'inv_sys_1', code: 'SYS888', type: 'system', createdBy: 'admin', creatorRole: 'super_admin', usageCount: 14, maxUses: null, status: 'active', createdAt: '2026-01-01 00:00:00' },
      { id: 'inv_sys_2', code: 'SYS100', type: 'system', createdBy: 'admin', creatorRole: 'super_admin', usageCount: 8, maxUses: null, status: 'active', createdAt: '2026-01-01 00:00:00' },
      { id: 'inv_sys_3', code: 'TRADEVIP', type: 'system', createdBy: 'admin', creatorRole: 'super_admin', usageCount: 5, maxUses: null, status: 'active', createdAt: '2026-01-01 00:00:00' },
      { id: 'inv_sys_4', code: 'ALPHA99', type: 'system', createdBy: 'admin', creatorRole: 'super_admin', usageCount: 12, maxUses: null, status: 'active', createdAt: '2026-01-01 00:00:00' },
      { id: 'inv_sys_5', code: 'VELORA888', type: 'system', createdBy: 'admin', creatorRole: 'super_admin', usageCount: 3, maxUses: null, status: 'active', createdAt: '2026-02-18 18:00:00' },
    ];

    const allUsers = getAllUsers();
    const userCodes = allUsers.map((u) => ({
      id: 'inv_user_' + u.uid,
      code: u.inviteCode || u.uid,
      type: 'user',
      createdBy: `${u.uid} (${u.username})`,
      creatorRole: 'user',
      usageCount: allUsers.filter((other) => other.referredBy === (u.inviteCode || u.uid) || other.referredBy === u.uid).length,
      maxUses: null,
      status: 'active',
      createdAt: u.createdAt || '2026-05-01 10:00:00',
    }));

    return res.json({ success: true, invites: [...SYSTEM_CODES, ...userCodes] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch invites' });
  }
});

/**
 * POST /api/auth/login
 * Strict password verification on login against local SQLite credentials
 */
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter your username.' });
    }
    if (!password) {
      return res.status(400).json({ success: false, message: 'Please enter your password.' });
    }

    const user = findUserForLogin(username.trim());
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found. Please register first.' });
    }

    if (user.status === 'frozen') {
      return res.status(403).json({ success: false, message: 'Your account is frozen. Please contact customer service.' });
    }

    if (user.password !== password) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password. Please verify your password and try again.',
      });
    }

    const effectiveTodayCount = resolveEffectiveTodayCount(user);

    return res.json({
      success: true,
      message: 'Login successful!',
      user: {
        id: user.id || ('user_' + user.uid),
        uid: user.uid,
        username: user.username,
        withdrawalPassword: user.withdrawalPassword || null,
        inviteCode: user.inviteCode || user.uid,
        referredBy: user.referredBy,
        balance: user.balance,
        frozenBalance: user.frozenBalance,
        totalDeposit: typeof user.totalDeposit === 'number' ? user.totalDeposit : 0,
        totalWithdrawal: typeof user.totalWithdrawal === 'number' ? user.totalWithdrawal : 0,
        vipLevel: user.vipLevel,
        avatarUrl: user.avatarUrl,
        wallet: normalizeWallet(user.wallet),
        todayOrdersCount: effectiveTodayCount,
        todayCompletedCount: effectiveTodayCount,
        todayCommission: user.todayCommission || 0,
        yesterdayCommission: user.yesterdayCommission || 0,
        lastActiveDate: user.lastActiveDate || '',
        cycleNumber: user.cycleNumber || 1,
        cycleStartBalance: user.cycleStartBalance,
        currentCycleTasks: user.currentCycleTasks || 0,
        completedTasksCount: user.completedTasksCount || 0,
        comboOrderStep: user.comboOrderStep || 14,
        cycleApprovedByAdmin: user.cycleApprovedByAdmin === true,
        isVipAccount: user.isVipAccount === true,
        isLockedAccount: user.isLockedAccount === true,
        customCombos: Array.isArray(user.customCombos) ? user.customCombos : [],
        taxPaid: user.taxPaid === true,
        workPermission: user.workPermission === true,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
});

/**
 * POST /api/user/avatar
 * Update and store profile photo URL in local SQLite database
 */
app.post('/api/user/avatar', (req, res) => {
  try {
    const { userId, avatarUrl } = req.body;
    if (!userId || !avatarUrl) {
      return res.status(400).json({ success: false, message: 'User ID and avatar URL are required.' });
    }

    const updated = updateUserFields({ id: userId, uid: userId }, { avatarUrl });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({
      success: true,
      message: 'Profile photo updated successfully!',
      avatarUrl: updated.avatarUrl,
    });
  } catch (error) {
    console.error('Avatar update error:', error);
    return res.status(500).json({ success: false, message: 'Server error updating avatar.' });
  }
});

/**
 * POST /api/tasks/simulate
 * Simulates task completion, handles cycle progression, and saves record to SQLite
 */
app.post('/api/tasks/simulate', (req, res) => {
  try {
    const { userId, taskIndex, startBalance } = req.body;

    const user = findUserByIdentifier({ id: userId, uid: userId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const currentTask = taskIndex || user.currentCycleTasks + 1;
    const cycle = user.cycleNumber || 1;
    const initialCycleBal = startBalance || user.cycleStartBalance || 30;

    let commission = 0;
    let isCombo = false;
    const productPrice = +(user.balance * 0.45).toFixed(2);

    if (cycle === 2 && initialCycleBal >= 30 && initialCycleBal <= 40) {
      const totalProfitTarget = 300;
      const basePerTaskProfit = totalProfitTarget / 25;
      commission = +(basePerTaskProfit * (0.85 + Math.random() * 0.3)).toFixed(4);
    } else {
      commission = +(productPrice * 0.005).toFixed(4);
    }

    if (user.comboOrderStep === currentTask) {
      isCombo = true;
      commission = +(commission * 3.5).toFixed(4);
    }

    const balanceBefore = user.balance;
    const balanceAfter = +(user.balance + commission).toFixed(4);
    const orderNum = 'ORD' + Date.now().toString().slice(-8) + Math.floor(100 + Math.random() * 900);

    runTransaction(() => {
      updateUserFields(
        { uid: user.uid },
        {
          balance: balanceAfter,
          currentCycleTasks: currentTask,
          completedTasksCount: (user.completedTasksCount || 0) + 1,
        }
      );

      upsertOrder({
        orderId: 'ord_' + orderNum,
        orderNo: orderNum,
        userUid: user.uid,
        userId: user.id,
        username: user.username,
        taskNumber: currentTask,
        cycleNumber: cycle,
        productTitle: `Premium Asset Order #${currentTask}`,
        orderAmount: productPrice,
        commission,
        isComboOrder: isCombo,
        comboStepNumber: isCombo ? currentTask : 0,
        status: 'completed',
        balanceBefore,
        balanceAfter,
      });
    });

    return res.json({
      success: true,
      orderNumber: orderNum,
      taskNumber: currentTask,
      cycleNumber: cycle,
      commission,
      newBalance: balanceAfter,
      isCombo,
    });
  } catch (error) {
    console.error('Task simulation error:', error);
    return res.status(500).json({ success: false, message: 'Server error simulating task.' });
  }
});

/**
 * GET & POST /api/combos/rules
 * Fetch and configure VIP combo rules in SQLite
 */
app.get('/api/combos/rules', (req, res) => {
  try {
    const rules = getComboRules();
    return res.json({ success: true, rules });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error fetching combo rules.' });
  }
});

app.post('/api/combos/rules', (req, res) => {
  try {
    const { targetUserUid, customCombos } = req.body;
    if (targetUserUid && Array.isArray(customCombos)) {
      replaceComboRulesForUser(targetUserUid, customCombos);
    }
    return res.json({ success: true, message: 'Custom combo rules saved successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error saving combo rules.' });
  }
});

/**
 * GET /api/withdrawals
 * Returns all withdrawal requests from local SQLite database (optionally filtered by userUid / userId)
 */
app.get('/api/withdrawals', (req, res) => {
  try {
    const rawUid = String(req.query.userUid || req.query.userId || '').trim();
    const list = rawUid
      ? getWithdrawalsByUser({ uid: rawUid, id: rawUid })
      : getAllWithdrawals();
    return res.json({ success: true, withdrawals: list });
  } catch (err) {
    console.error('Error loading withdrawals:', err);
    return res.status(500).json({ success: false, message: 'Failed to load withdrawals.' });
  }
});

/**
 * POST /api/withdrawals/request
 * Validates withdrawal password, wallet, lock state, 25-task cycle, mandatory VIP/high-balance tax,
 * applies 5% withdrawal fee, deducts balance atomically, and persists pending withdrawal in SQLite.
 */
app.post('/api/withdrawals/request', (req, res) => {
  try {
    const {
      id: requestedId,
      userId,
      userUid,
      amount,
      withdrawalPassword,
      walletAddress: requestedWalletAddress,
    } = req.body || {};

    const lookupId = String(userUid || userId || '').trim();
    const user = findUserByIdentifier({ uid: lookupId, id: userId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (!user.withdrawalPassword) {
      return res.status(400).json({
        success: false,
        code: 'NO_WITHDRAWAL_PASSWORD_SET',
        message: 'Please set a withdrawal security password first.',
      });
    }
    if (String(user.withdrawalPassword) !== String(withdrawalPassword ?? '')) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_WITHDRAWAL_PASSWORD',
        message: 'Incorrect withdrawal security password.',
      });
    }

    const boundWalletAddress =
      (user.wallet && user.wallet.walletAddress && String(user.wallet.walletAddress).trim()) ||
      (typeof requestedWalletAddress === 'string' && requestedWalletAddress.trim()) ||
      '';
    if (!boundWalletAddress) {
      return res.status(400).json({
        success: false,
        code: 'NO_WALLET_SET',
        message: 'Please bind a TRC-20 wallet address first.',
      });
    }

    if (user.isLockedAccount) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: 'Withdrawal locked for security review. Please contact Customer Support.',
      });
    }

    const withdrawAmt = parseFloat(amount);
    if (isNaN(withdrawAmt) || withdrawAmt <= 0) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_AMOUNT',
        message: 'Invalid withdrawal amount.',
      });
    }
    const currentUserBalance = Number(user.balance || 0);
    if (withdrawAmt - currentUserBalance > 0.0001) {
      return res.status(400).json({
        success: false,
        code: 'INSUFFICIENT_BALANCE',
        message: `Insufficient balance for this withdrawal. Available: ${currentUserBalance.toFixed(2)} USDT.`,
      });
    }
    const effectiveWithdrawAmt = Math.min(withdrawAmt, currentUserBalance);

    const userCycleTasks = Number(user.currentCycleTasks || 0);
    const hasWorkPermission = user.workPermission === true;
    if (hasWorkPermission && userCycleTasks < 25) {
      return res.status(400).json({
        success: false,
        code: 'CYCLE_INCOMPLETE',
        message: 'Please complete 25 orders first, then you can withdraw.',
      });
    }

    const isMandatoryTaxAccount = user.isVipAccount === true || currentUserBalance >= 50000;
    if (isMandatoryTaxAccount && !user.taxPaid) {
      return res.status(403).json({
        success: false,
        code: 'TAX_REQUIRED',
        message: user.isVipAccount
          ? 'Mandatory 25% VIP account tax settlement is required before withdrawal.'
          : 'Mandatory 25% high-balance tax settlement is required before withdrawal.',
      });
    }

    const feePercent = 5;
    const feeAmount = +(effectiveWithdrawAmt * 0.05).toFixed(4);
    const netAmount = +(effectiveWithdrawAmt - feeAmount).toFixed(4);
    const taxPercent = isMandatoryTaxAccount ? 25 : 0;
    const taxAmount = isMandatoryTaxAccount ? +(effectiveWithdrawAmt * 0.25).toFixed(4) : 0;

    const balanceBefore = currentUserBalance;
    const balanceAfter = Math.max(0, +(currentUserBalance - effectiveWithdrawAmt).toFixed(4));
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    const outcome = runTransaction(() => {
      const updatedUser = updateUserFields(
        { uid: user.uid },
        { balance: balanceAfter, taxPaid: false }
      );
      const record = insertWithdrawalRecord({
        id: requestedId ? String(requestedId) : undefined,
        userId: user.id || ('user_' + user.uid),
        userUid: String(user.uid),
        username: user.username,
        amount: effectiveWithdrawAmt,
        userBalanceAtRequest: balanceBefore,
        isHighBalanceTaxApplied: isMandatoryTaxAccount,
        taxPercent,
        taxAmount,
        feePercent,
        feeAmount,
        netAmount,
        currency: 'USDT',
        walletAddress: boundWalletAddress,
        protocol: (user.wallet && user.wallet.protocol) || 'TRC-20',
        status: 'pending',
        createdAt: nowStr,
      });
      return { record, updatedUser };
    });

    return res.json({
      success: true,
      message: `Withdrawal request for ${effectiveWithdrawAmt.toFixed(2)} USDT submitted! (Net payout after 5% fee: ${netAmount.toFixed(2)} USDT). Status: Pending review by Admin.`,
      record: outcome.record,
      user: outcome.updatedUser
        ? { ...outcome.updatedUser, wallet: normalizeWallet(outcome.updatedUser.wallet) }
        : null,
    });
  } catch (error) {
    console.error('Withdrawal error:', error);
    return res.status(500).json({ success: false, message: 'Server error processing withdrawal.' });
  }
});

// In-flight lock set keyed by withdrawalId to prevent duplicate concurrent approve/reject races
const IN_FLIGHT_WITHDRAWAL_MUTATIONS = new Set();

/**
 * POST /api/withdrawals/approve
 * Atomically marks a pending withdrawal as completed in SQLite and records reviewer metadata.
 */
app.post('/api/withdrawals/approve', (req, res) => {
  const { withdrawalId, adminUsername } = req.body || {};
  const cleanId = String(withdrawalId || '').trim();
  if (!cleanId) {
    return res.status(400).json({ success: false, message: 'Withdrawal ID is required.' });
  }

  if (IN_FLIGHT_WITHDRAWAL_MUTATIONS.has(cleanId)) {
    return res.status(409).json({
      success: false,
      message: 'Withdrawal action is already in progress. Please wait.',
    });
  }

  IN_FLIGHT_WITHDRAWAL_MUTATIONS.add(cleanId);
  try {
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const reviewer = String(adminUsername || 'admin').trim() || 'admin';

    const outcome = runTransaction(() => {
      const target = getWithdrawalById(cleanId);
      if (!target) {
        return {
          httpStatus: 404,
          body: { success: false, message: 'Withdrawal record not found.' },
        };
      }

      if (target.status === 'completed' || target.status === 'approved') {
        const currentUser = findUserByIdentifier({
          uid: target.userUid,
          id: target.userId,
          username: target.username,
        });
        return {
          httpStatus: 200,
          body: {
            success: true,
            alreadyProcessed: true,
            message: `Withdrawal ${cleanId} has already been approved.`,
            withdrawal: target,
            user: currentUser
              ? { ...currentUser, wallet: normalizeWallet(currentUser.wallet) }
              : null,
          },
        };
      }

      if (target.status === 'rejected') {
        return {
          httpStatus: 400,
          body: {
            success: false,
            message: 'Withdrawal was already rejected and refunded.',
          },
        };
      }

      const updatedWithdrawal = upsertWithdrawalRecord({
        ...target,
        status: 'completed',
        reviewedAt: nowStr,
        reviewedBy: reviewer,
      });

      const targetUser = findUserByIdentifier({
        uid: target.userUid,
        id: target.userId,
        username: target.username,
      });

      let updatedUser = null;
      if (targetUser) {
        const nextTotalWd = Number(
          ((Number(targetUser.totalWithdrawal || 0) || 0) + Number(target.amount || 0)).toFixed(4)
        );
        updatedUser = updateUserFields({ uid: targetUser.uid }, { totalWithdrawal: nextTotalWd });
      }

      const appliedFeePercent = updatedWithdrawal.feePercent ?? 5;
      const appliedNetPercent = 100 - appliedFeePercent;
      const netPayout =
        updatedWithdrawal.netAmount ||
        Number((updatedWithdrawal.amount * (appliedNetPercent / 100)).toFixed(4));

      return {
        httpStatus: 200,
        body: {
          success: true,
          message: `Withdrawal approved! Net payout of ${netPayout} USDT (${appliedNetPercent}% after ${appliedFeePercent}% fee) sent to wallet.`,
          withdrawal: updatedWithdrawal,
          user: updatedUser
            ? { ...updatedUser, wallet: normalizeWallet(updatedUser.wallet) }
            : null,
        },
      };
    });

    return res.status(outcome.httpStatus).json(outcome.body);
  } catch (error) {
    console.error('Withdrawal approve error:', error);
    return res.status(500).json({ success: false, message: 'Failed to approve withdrawal: ' + error.message });
  } finally {
    IN_FLIGHT_WITHDRAWAL_MUTATIONS.delete(cleanId);
  }
});

/**
 * POST /api/withdrawals/reject
 * Atomically marks a pending withdrawal as rejected in SQLite and refunds the requested amount ONCE.
 */
app.post('/api/withdrawals/reject', (req, res) => {
  const { withdrawalId, reason, adminUsername } = req.body || {};
  const cleanId = String(withdrawalId || '').trim();
  if (!cleanId) {
    return res.status(400).json({ success: false, message: 'Withdrawal ID is required.' });
  }

  if (IN_FLIGHT_WITHDRAWAL_MUTATIONS.has(cleanId)) {
    return res.status(409).json({
      success: false,
      message: 'Withdrawal action is already in progress. Please wait.',
    });
  }

  IN_FLIGHT_WITHDRAWAL_MUTATIONS.add(cleanId);
  try {
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const reviewer = String(adminUsername || 'admin').trim() || 'admin';
    const rejectReason = String(reason || 'Address verification failed').trim() || 'Address verification failed';

    const outcome = runTransaction(() => {
      const target = getWithdrawalById(cleanId);
      if (!target) {
        return {
          httpStatus: 404,
          body: { success: false, message: 'Withdrawal record not found.' },
        };
      }

      if (target.status === 'rejected' || target.refunded) {
        const currentUser = findUserByIdentifier({
          uid: target.userUid,
          id: target.userId,
          username: target.username,
        });
        return {
          httpStatus: 200,
          body: {
            success: true,
            alreadyProcessed: true,
            message: `Withdrawal ${cleanId} was already rejected and refunded.`,
            withdrawal: target,
            user: currentUser
              ? { ...currentUser, wallet: normalizeWallet(currentUser.wallet) }
              : null,
          },
        };
      }

      if (target.status === 'completed' || target.status === 'approved') {
        return {
          httpStatus: 400,
          body: {
            success: false,
            message: 'Withdrawal has already been completed and cannot be rejected.',
          },
        };
      }

      const targetUser = findUserByIdentifier({
        uid: target.userUid,
        id: target.userId,
        username: target.username,
      });

      let updatedUser = null;
      if (targetUser) {
        const refundedBalance = Number(
          ((Number(targetUser.balance || 0) || 0) + Number(target.amount || 0)).toFixed(4)
        );
        updatedUser = updateUserFields({ uid: targetUser.uid }, { balance: refundedBalance });
      }

      const updatedWithdrawal = upsertWithdrawalRecord({
        ...target,
        status: 'rejected',
        rejectionReason: rejectReason,
        adminRemarks: rejectReason,
        reviewedAt: nowStr,
        reviewedBy: reviewer,
        refunded: true,
      });

      return {
        httpStatus: 200,
        body: {
          success: true,
          message: 'Withdrawal rejected and funds refunded to user.',
          withdrawal: updatedWithdrawal,
          user: updatedUser
            ? { ...updatedUser, wallet: normalizeWallet(updatedUser.wallet) }
            : null,
        },
      };
    });

    return res.status(outcome.httpStatus).json(outcome.body);
  } catch (error) {
    console.error('Withdrawal reject error:', error);
    return res.status(500).json({ success: false, message: 'Failed to reject withdrawal: ' + error.message });
  } finally {
    IN_FLIGHT_WITHDRAWAL_MUTATIONS.delete(cleanId);
  }
});

// ==============================================================================
// 4.1 ADMIN SECURE ROUTE PROTECTION & AUTHENTICATION MIDDLEWARE
// ==============================================================================

const verifyAdminAuth = (req, res, next) => {
  const token =
    req.headers['x-admin-token'] ||
    req.headers['authorization']?.replace(/^Bearer\s+/i, '');

  if (!token || (token !== 'admin_super_secret_token_2026' && token !== 'adm_sec_998877665544')) {
    return res.status(403).json({
      success: false,
      message: 'Access Denied: Missing or invalid administrator authorization credentials.',
    });
  }
  next();
};

app.post('/api/admin/login', (req, res) => {
  const { username, password, securityPin } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Admin username and password are required.' });
  }

  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();
  const cleanPin = securityPin ? securityPin.trim() : '';

  const isSuperAdmin = cleanUser === 'admin' && cleanPass === 'admin123' && (!cleanPin || cleanPin === '9988');
  const isFinanceAdmin = cleanUser === 'sub_finance' && cleanPass === 'finance123';
  const isOpsAdmin = cleanUser === 'sub_moderator' && cleanPass === 'ops123';

  if (isSuperAdmin || isFinanceAdmin || isOpsAdmin) {
    const role = isSuperAdmin ? 'super_admin' : 'sub_admin';
    return res.json({
      success: true,
      message: 'Administrator authentication verified.',
      token: 'admin_super_secret_token_2026',
      admin: {
        username: cleanUser,
        role,
        name: isSuperAdmin ? 'Super Admin' : cleanUser === 'sub_finance' ? 'Finance Manager' : 'Operations Manager',
      },
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Access Denied: Invalid administrator credentials or Master PIN.',
  });
});

app.get('/api/admin/verify', verifyAdminAuth, (req, res) => {
  return res.json({
    success: true,
    message: 'Administrator session active and verified.',
  });
});

// ==============================================================================
// 4.2 CUSTOMER SERVICE LIVE CHAT REST API ROUTES
// ==============================================================================

app.get('/api/chat/threads', (req, res) => {
  try {
    const allMessages = getChatMessages();
    const userMap = new Map(getAllUsers().map((u) => [String(u.uid), u]));
    const threadsMap = new Map();

    allMessages.forEach((msg) => {
      const uid = String(msg.userUid);
      const userObj = userMap.get(uid);
      const existing = threadsMap.get(uid);
      const isUnreadForAdmin = msg.sender === 'user' && !msg.readByAdmin;

      const previewText =
        msg.text && String(msg.text).trim()
          ? String(msg.text).trim()
          : msg.imageUrl
          ? '[Photo attachment]'
          : '';

      if (!existing) {
        threadsMap.set(uid, {
          userUid: uid,
          username: userObj?.username || msg.username || `User_${uid}`,
          vipLevel: userObj?.vipLevel ?? 0,
          avatarUrl: userObj?.avatarUrl || '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
          balance: typeof userObj?.balance === 'number' ? userObj.balance : 0,
          lastMessage: previewText,
          lastSender: msg.sender,
          lastTimestamp: msg.timestamp,
          unreadCount: isUnreadForAdmin ? 1 : 0,
          totalMessages: 1,
        });
      } else {
        existing.totalMessages += 1;
        if (isUnreadForAdmin) {
          existing.unreadCount += 1;
        }
        if (String(msg.timestamp || '') >= String(existing.lastTimestamp || '')) {
          existing.lastMessage = previewText;
          existing.lastSender = msg.sender;
          existing.lastTimestamp = msg.timestamp;
        }
        if (userObj?.username) {
          existing.username = userObj.username;
        }
      }
    });

    const threads = Array.from(threadsMap.values()).sort((a, b) =>
      String(b.lastTimestamp || '').localeCompare(String(a.lastTimestamp || ''))
    );
    const totalUnread = threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0);

    return res.json({ success: true, threads, totalUnread });
  } catch (err) {
    console.error('Error fetching chat threads:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load chat threads.' });
  }
});

app.get('/api/chat/messages/:userId', (req, res) => {
  try {
    const rawUserId = String(req.params.userId || '').trim();
    if (!rawUserId) {
      return res.status(400).json({ success: false, message: 'userId is required.' });
    }
    const matchedUser = findUserByIdentifier({ uid: rawUserId, id: rawUserId });
    const resolvedUid = matchedUser ? String(matchedUser.uid) : rawUserId;
    const messages = getChatMessages(resolvedUid);
    return res.json({ success: true, messages });
  } catch (err) {
    console.error('Error fetching user chat messages:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load messages.' });
  }
});

app.get('/api/chat/messages', (req, res) => {
  try {
    const rawUserId = String(req.query.userId || req.query.userUid || '').trim();
    if (!rawUserId) {
      const messages = getChatMessages();
      return res.json({ success: true, messages });
    }
    const matchedUser = findUserByIdentifier({ uid: rawUserId, id: rawUserId });
    const resolvedUid = matchedUser ? String(matchedUser.uid) : rawUserId;
    const messages = getChatMessages(resolvedUid);
    return res.json({ success: true, messages });
  } catch (err) {
    console.error('Error fetching chat messages:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load messages.' });
  }
});

const handleSendChatMessage = (req, res) => {
  try {
    const {
      id,
      userUid,
      userId,
      username,
      sender,
      adminName,
      text,
      message,
      imageUrl,
      imageName,
      timestamp,
    } = req.body || {};

    const rawUidOrId = String(userUid || userId || '').trim();
    const matchedByUidOrId = findUserByIdentifier({ uid: rawUidOrId, id: rawUidOrId });
    const cleanUid = matchedByUidOrId ? String(matchedByUidOrId.uid) : rawUidOrId;
    const cleanText = String(text !== undefined ? text : message || '').trim();
    const rawImageUrl = typeof imageUrl === 'string' ? imageUrl.trim() : '';
    const isValidImageUrl =
      !rawImageUrl ||
      rawImageUrl.startsWith('/api/chat/uploads/') ||
      rawImageUrl.startsWith('data:image/') ||
      /^https?:\/\//i.test(rawImageUrl);
    const cleanImageUrl = isValidImageUrl && rawImageUrl ? rawImageUrl : undefined;
    const cleanImageName =
      cleanImageUrl && typeof imageName === 'string' && imageName.trim()
        ? imageName.trim().slice(0, 120)
        : undefined;
    const cleanSender = sender === 'admin' ? 'admin' : 'user';
    const cleanTimestamp =
      typeof timestamp === 'string' && timestamp.trim()
        ? timestamp.trim()
        : new Date().toISOString();

    if (!cleanUid || (!cleanText && !cleanImageUrl)) {
      return res.status(400).json({
        success: false,
        message: 'User ID and either message text or an image attachment are required.',
      });
    }

    const userObj = matchedByUidOrId || findUserByIdentifier({ uid: cleanUid });
    const resolvedUsername = String(username || userObj?.username || `User_${cleanUid}`).trim();
    const msgId =
      id && String(id).trim()
        ? String(id).trim()
        : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const existing = findChatMessageById(msgId);
    if (existing) {
      return res.status(200).json({
        success: true,
        message: 'Message sent successfully',
        chatMessage: existing,
      });
    }

    const newMessage = insertChatMessage({
      id: msgId,
      userUid: cleanUid,
      username: resolvedUsername,
      sender: cleanSender,
      adminName: cleanSender === 'admin' ? String(adminName || 'Support Agent') : undefined,
      text: cleanText,
      imageUrl: cleanImageUrl,
      imageName: cleanImageName,
      timestamp: cleanTimestamp,
      readByAdmin: cleanSender === 'admin',
      readByUser: cleanSender === 'user',
    });

    broadcastChatEvent({ type: 'chat:message', message: newMessage }, cleanUid);

    return res.status(200).json({
      success: true,
      message: 'Message sent successfully',
      chatMessage: newMessage,
    });
  } catch (err) {
    console.error('Error saving chat message:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to send message.' });
  }
};

app.post('/api/chat/send', handleSendChatMessage);
app.post('/api/support/message', handleSendChatMessage);
app.post('/api/chat/messages', handleSendChatMessage);

app.post('/api/chat/upload', (req, res) => {
  try {
    const { dataUrl, fileName } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ success: false, message: 'Image data is required.' });
    }

    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(
      dataUrl.trim()
    );
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Only valid JPEG, PNG, WEBP, or GIF images are supported.',
      });
    }

    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Uploaded image must be between 1 byte and 10 MB.',
      });
    }

    const extMap = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    const ext = extMap[mimeType] || 'png';
    const safeFilename = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

    ensureChatUploadsDir();
    fs.writeFileSync(path.join(CHAT_UPLOADS_DIR, safeFilename), buffer);
    saveChatUpload({ filename: safeFilename, mimeType, dataBase64: base64Data });

    const cleanOrigName =
      typeof fileName === 'string' && fileName.trim()
        ? path.basename(fileName.trim()).slice(0, 100)
        : safeFilename;

    return res.status(200).json({
      success: true,
      imageUrl: `/api/chat/uploads/${safeFilename}`,
      fileName: cleanOrigName,
    });
  } catch (err) {
    console.error('Error uploading chat image:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to upload image.' });
  }
});

app.get('/api/chat/uploads/:filename', (req, res) => {
  try {
    const safeName = path.basename(String(req.params.filename || '').trim());
    if (!safeName || !/^[A-Za-z0-9_.-]+$/.test(safeName)) {
      return res.status(400).json({ success: false, message: 'Invalid image filename.' });
    }

    const ext = path.extname(safeName).toLowerCase();
    const mimeMap = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
    };
    const defaultMime = mimeMap[ext] || 'image/png';

    const filePath = path.join(CHAT_UPLOADS_DIR, safeName);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', defaultMime);
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      return res.sendFile(filePath);
    }

    const record = getChatUpload(safeName);
    if (record && record.dataBase64) {
      const buffer = Buffer.from(record.dataBase64, 'base64');
      try {
        ensureChatUploadsDir();
        fs.writeFileSync(filePath, buffer);
      } catch {}
      res.setHeader('Content-Type', record.mimeType || defaultMime);
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      return res.send(buffer);
    }

    return res.status(404).json({ success: false, message: 'Chat image not found.' });
  } catch (err) {
    console.error('Error serving chat image:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load chat image.' });
  }
});

app.post('/api/chat/read', (req, res) => {
  try {
    const { userUid, reader } = req.body || {};
    const cleanUid = String(userUid || '').trim();
    if (!cleanUid || (reader !== 'admin' && reader !== 'user')) {
      return res.status(400).json({ success: false, message: 'Valid userUid and reader are required.' });
    }

    markChatMessagesRead(cleanUid, reader);
    broadcastChatEvent({ type: 'chat:read', userUid: cleanUid, reader }, cleanUid);

    return res.json({ success: true });
  } catch (err) {
    console.error('Error marking chat read:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to update read status.' });
  }
});

// ==============================================================================
// 4.3 REAL-TIME USER MONITORING REST API ROUTES
// ==============================================================================

app.get('/api/monitoring/users', (req, res) => {
  try {
    const records = getMergedMonitoringRecords();
    const onlineCount = records.filter((r) => r.isOnline).length;
    return res.json({ success: true, records, onlineCount });
  } catch (err) {
    console.error('Error fetching monitoring records:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load monitoring data.' });
  }
});

app.post('/api/monitoring/event', async (req, res) => {
  try {
    const {
      eventType,
      userUid,
      username,
      copiedAddress,
      activePlatform,
      clientGeo,
    } = req.body || {};

    const cleanUid = String(userUid || '').trim();
    if (!cleanUid) {
      return res.status(400).json({ success: false, message: 'userUid is required.' });
    }

    const nowIso = new Date().toISOString();
    const existing = getMonitoringRecordByUid(cleanUid) || {};
    const userObj = findUserByIdentifier({ uid: cleanUid });

    const patch = {
      username: username || userObj?.username || existing.username || `User_${cleanUid}`,
      lastActiveAt: nowIso,
    };

    if (eventType === 'session_start') {
      if (!existing.lastLoginAt) {
        patch.lastLoginAt = nowIso;
      } else if (existing.lastActiveAt) {
        const gapMs = Date.now() - new Date(existing.lastActiveAt).getTime();
        if (isNaN(gapMs) || gapMs > 5 * 60 * 1000) {
          patch.lastLoginAt = nowIso;
        }
      }

      const serverIp = extractClientIp(req);
      if (serverIp && !isPrivateOrLocalIp(serverIp)) {
        patch.lastIp = serverIp;
        const geo = await lookupIpGeo(serverIp);
        if (geo) {
          patch.locationCountry = geo.country;
          patch.locationCity = geo.city;
          patch.locationRegion = geo.region;
        }
      } else {
        if (clientGeo && typeof clientGeo === 'object') {
          if (clientGeo.ip) patch.lastIp = String(clientGeo.ip);
          if (clientGeo.country) patch.locationCountry = String(clientGeo.country);
          if (clientGeo.city) patch.locationCity = String(clientGeo.city);
          if (clientGeo.region) patch.locationRegion = String(clientGeo.region);
        } else if (!existing.locationCountry) {
          patch.lastIp = serverIp || '127.0.0.1';
          patch.locationCountry = 'Local Network';
          patch.locationCity = 'Preview Session';
        }
      }
    } else if (eventType === 'copy_trc20') {
      patch.lastCopiedTrc20At = nowIso;
      if (copiedAddress) {
        patch.lastCopiedTrc20Address = String(copiedAddress).trim();
      }
      patch.copyCount = (existing.copyCount || 0) + 1;
    } else if (eventType === 'platform_select') {
      if (activePlatform) {
        patch.activePlatform = String(activePlatform);
      }
    }

    const record = upsertMonitoringRecord(cleanUid, patch);
    return res.json({ success: true, record });
  } catch (err) {
    console.warn('Monitoring event error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to record monitoring event.' });
  }
});

// ==============================================================================
// 4.4 ADMIN ACCOUNT & ORDER RECOVERY ENDPOINT
// ==============================================================================

app.post('/api/admin/recover-user-state', (req, res) => {
  try {
    const { userUid, userId, userUpdates, activeOrderAction, activeOrderPayload } = req.body || {};
    const cleanUid = String(userUid || '').trim();
    const cleanId = String(userId || '').trim();

    if (!cleanUid && !cleanId) {
      return res.status(400).json({ success: false, message: 'User UID or ID is required.' });
    }

    const targetUser = findUserByIdentifier({ uid: cleanUid, id: cleanId });
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found.' });
    }

    const targetUid = String(targetUser.uid);
    const normalizedUpdates = { ...(userUpdates || {}) };
    if (
      !targetUser.isVipAccount &&
      normalizedUpdates.isVipAccount === true &&
      normalizedUpdates.taxPaid === undefined
    ) {
      normalizedUpdates.taxPaid = false;
    }

    const result = runTransaction(() => {
      const updatedUser = updateUserFields({ uid: targetUid }, normalizedUpdates);
      let updatedActiveOrder = null;

      if (activeOrderAction === 'clear') {
        clearIncompleteOrdersForUser(targetUid);
      } else if ((activeOrderAction === 'update' || activeOrderAction === 'create') && activeOrderPayload) {
        const ordNo = String(activeOrderPayload.orderNo || ('260' + Date.now()));
        const ordId = String(activeOrderPayload.id || activeOrderPayload.orderId || ('ord_' + Date.now()));
        const cleanOrder = {
          ...activeOrderPayload,
          id: ordId,
          orderId: ordId,
          orderNo: ordNo,
          userUid: targetUid,
          userId: cleanId || updatedUser?.id || ('user_' + targetUid),
          username: updatedUser?.username || activeOrderPayload.username || '',
          taskNumber: Number(activeOrderPayload.comboStepNumber || normalizedUpdates.currentCycleTasks || 1),
          cycleNumber: Number(normalizedUpdates.cycleNumber || updatedUser?.cycleNumber || 1),
          status: 'incomplete',
        };

        clearIncompleteOrdersForUser(targetUid, ordNo);
        updatedActiveOrder = upsertOrder(cleanOrder);
      }

      return { updatedUser, updatedActiveOrder };
    });

    return res.json({
      success: true,
      message: `Account state recovered for UID ${targetUid}.`,
      user: result.updatedUser,
      activeOrder: result.updatedActiveOrder,
    });
  } catch (err) {
    console.error('Admin recover user state error:', err);
    return res.status(500).json({ success: false, message: 'Failed to recover user state: ' + err.message });
  }
});

// ==============================================================================
// 5. STANDALONE PRODUCTION (dist/) & OPTIONAL DEV VITE ASSET SERVING
// ==============================================================================

const distDir = path.join(__dirname, 'dist');
const distIndexFile = path.join(distDir, 'index.html');
const publicDir = path.join(__dirname, 'public');
const isExplicitDevMode = process.argv.includes('--dev');

let viteMiddlewareHandler = null;
let viteSetupError = null;

const setupFrontendServing = async () => {
  if (isExplicitDevMode) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true, allowedHosts: true },
        appType: 'spa',
      });
      viteMiddlewareHandler = vite.middlewares;
      console.log('Vite dev middleware initialized successfully');
    } catch (err) {
      viteSetupError = err;
      console.warn('Vite dev middleware unavailable, serving dist/ build:', err?.message || err);
    }
    return;
  }

  // Production / VPS mode: never start Vite dev server.
  // If pre-built dist/index.html is missing, build it once with lightweight non-Vite esbuild builder.
  if (!fs.existsSync(distIndexFile)) {
    try {
      console.log('[Server] dist/index.html not found — running lightweight non-Vite build...');
      const { buildLite } = await import('./scripts/build-lite.mjs');
      await buildLite({ rootDir: __dirname, outDir: distDir });
    } catch (err) {
      console.error('[Server] Lightweight fallback build failed:', err?.message || err);
    }
  }
};

const frontendReadyPromise = setupFrontendServing();

app.get('/', (req, res, next) => {
  const accept = req.headers.accept || '';
  if (accept.includes('text/html') || accept === '*/*' || !accept) {
    return next();
  }
  return res.status(200).json({
    status: 'online',
    message: 'Server is running successfully.',
    health: '/api/health',
  });
});

const staticDist = express.static(distDir, {
  index: 'index.html',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  },
});

const staticPublic = express.static(publicDir);

app.use('/api', (req, res) => {
  return res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  if (req.path.startsWith('/api') || (req.originalUrl && req.originalUrl.startsWith('/api'))) {
    const statusCode = Number(err?.status || err?.statusCode || 500);
    return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
      success: false,
      message: err?.message || 'Internal server error.',
    });
  }
  return next(err);
});

app.use(async (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  await frontendReadyPromise;
  if (isExplicitDevMode && viteMiddlewareHandler) {
    return viteMiddlewareHandler(req, res, next);
  }
  if (isExplicitDevMode && viteSetupError) {
    return staticDist(req, res, (err) => (err ? next(err) : staticPublic(req, res, next)));
  }
  return staticDist(req, res, (err) => (err ? next(err) : staticPublic(req, res, next)));
});

app.get('*', async (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  await frontendReadyPromise;
  if (isExplicitDevMode && viteMiddlewareHandler) {
    return viteMiddlewareHandler(req, res, next);
  }
  if (fs.existsSync(distIndexFile)) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(distIndexFile);
  }
  return res
    .status(503)
    .send('Frontend production build (dist/index.html) not found. Please upload dist/ or run "npm run build:lite".');
});

const server = app.listen(PORT, HOST, () => {
  const modeLabel = isExplicitDevMode
    ? 'development (Vite middleware)'
    : 'production (standalone dist)';
  console.log(`======================================================================`);
  console.log(`WorldexaGlobal Server [${modeLabel}] listening on http://${HOST}:${PORT}`);
  console.log(`Database: ${DB_FILE_PATH}`);
  console.log(`Health check: http://${HOST}:${PORT}/api/health`);
  console.log(`======================================================================`);
});

server.on('error', (err) => {
  console.error('HTTP Server listen error:', err);
});

// Attach WebSocket Servers on /ws/chat and /ws/monitor using a unified upgrade dispatcher
const wssChat = new WebSocketServer({ noServer: true });
const wssMonitor = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  try {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/chat') {
      wssChat.handleUpgrade(request, socket, head, (ws) => {
        wssChat.emit('connection', ws, request);
      });
    } else if (reqUrl.pathname === '/ws/monitor') {
      wssMonitor.handleUpgrade(request, socket, head, (ws) => {
        wssMonitor.emit('connection', ws, request);
      });
    }
  } catch {
    try {
      socket.destroy();
    } catch {}
  }
});

wssChat.on('connection', (ws, req) => {
  try {
    const reqUrl = new URL(req.url || '/ws/chat', `http://${req.headers.host || 'localhost'}`);
    ws.role = reqUrl.searchParams.get('role') === 'admin' ? 'admin' : 'user';
    ws.userUid = reqUrl.searchParams.get('userUid') || '';
  } catch {
    ws.role = 'user';
    ws.userUid = '';
  }

  chatClients.add(ws);

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(String(raw));
      if (data?.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      }
    } catch {}
  });

  ws.on('close', () => {
    chatClients.delete(ws);
  });

  ws.on('error', () => {
    chatClients.delete(ws);
  });
});

wssMonitor.on('connection', (ws, req) => {
  let role = 'user';
  let userUid = '';
  let username = '';
  try {
    const reqUrl = new URL(req.url || '/ws/monitor', `http://${req.headers.host || 'localhost'}`);
    role = reqUrl.searchParams.get('role') === 'admin' ? 'admin' : 'user';
    userUid = (reqUrl.searchParams.get('userUid') || '').trim();
    username = (reqUrl.searchParams.get('username') || '').trim();
  } catch {}

  ws.monitorRole = role;
  ws.monitorUserUid = userUid;

  if (role === 'admin') {
    monitorAdminClients.add(ws);
    try {
      const records = getMergedMonitoringRecords();
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'monitor:snapshot', records }));
      }
    } catch {}
  } else if (userUid) {
    if (!monitorUserSockets.has(userUid)) {
      monitorUserSockets.set(userUid, new Set());
    }
    monitorUserSockets.get(userUid).add(ws);

    const nowIso = new Date().toISOString();
    const serverIp = extractClientIp(req);
    const existing = getMonitoringRecordByUid(userUid) || {};
    const patch = {
      username: username || existing.username,
      lastActiveAt: nowIso,
    };
    if (serverIp && !isPrivateOrLocalIp(serverIp)) {
      patch.lastIp = serverIp;
    }
    upsertMonitoringRecord(userUid, patch);

    if (serverIp && !isPrivateOrLocalIp(serverIp) && (!existing.locationCountry || existing.lastIp !== serverIp)) {
      lookupIpGeo(serverIp)
        .then((geo) => {
          if (geo) {
            upsertMonitoringRecord(userUid, {
              locationCountry: geo.country,
              locationCity: geo.city,
              locationRegion: geo.region,
            });
          }
        })
        .catch(() => {});
    }
  }

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(String(raw));
      if (data?.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        if (role === 'user' && userUid) {
          upsertMonitoringRow(userUid, { lastActiveAt: new Date().toISOString() });
        }
      }
    } catch {}
  });

  const handleDisconnect = () => {
    if (role === 'admin') {
      monitorAdminClients.delete(ws);
    } else if (userUid) {
      const set = monitorUserSockets.get(userUid);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          monitorUserSockets.delete(userUid);
          upsertMonitoringRecord(userUid, {
            lastActiveAt: new Date().toISOString(),
          });
        }
      }
    }
  };

  ws.on('close', handleDisconnect);
  ws.on('error', handleDisconnect);
});

const gracefulShutdown = (signal) => {
  console.log(`Received ${signal}, closing WorldexaGlobal standalone server gracefully...`);
  try {
    wssChat.close();
    wssMonitor.close();
  } catch {}
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => {
    closeDatabase();
    process.exit(0);
  }, 5000).unref();
};

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;
