/**
 * ==============================================================================
 * SELF-CONTAINED LOCAL VPS DATABASE LAYER (SQLite via better-sqlite3)
 * File: ./data/worldexaglobal.db
 * - WAL mode enabled for concurrency and crash safety
 * - Auto-creates tables & indexes on startup
 * - Automatically imports legacy ./data/persistent_*.json and seeds initial pool
 * ==============================================================================
 */

import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const CHAT_UPLOADS_DIR = path.join(DATA_DIR, 'chat_uploads');

const rawDbPath = process.env.DB_PATH && String(process.env.DB_PATH).trim()
  ? String(process.env.DB_PATH).trim()
  : './data/worldexaglobal.db';
const resolvedDbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(ROOT_DIR, rawDbPath);

export const DB_FILE_PATH = resolvedDbPath;

export const ensureDataDir = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const dbParent = path.dirname(DB_FILE_PATH);
  if (!fs.existsSync(dbParent)) {
    fs.mkdirSync(dbParent, { recursive: true });
  }
};

export const ensureChatUploadsDir = () => {
  ensureDataDir();
  if (!fs.existsSync(CHAT_UPLOADS_DIR)) {
    fs.mkdirSync(CHAT_UPLOADS_DIR, { recursive: true });
  }
};

ensureDataDir();

const db = new Database(DB_FILE_PATH);
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

// Create relational schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    id TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    withdrawalPassword TEXT DEFAULT NULL,
    inviteCode TEXT NOT NULL,
    referredBy TEXT DEFAULT NULL,
    balance REAL NOT NULL DEFAULT 0.0,
    frozenBalance REAL NOT NULL DEFAULT 0.0,
    vipLevel INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    avatarUrl TEXT NOT NULL DEFAULT '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
    walletJson TEXT DEFAULT NULL,
    taxPaid INTEGER NOT NULL DEFAULT 0,
    taxAmountPaid REAL NOT NULL DEFAULT 0,
    totalDeposit REAL NOT NULL DEFAULT 0.0,
    totalWithdrawal REAL NOT NULL DEFAULT 0.0,
    todayOrdersCount INTEGER NOT NULL DEFAULT 0,
    todayCompletedCount INTEGER NOT NULL DEFAULT 0,
    todayCommission REAL NOT NULL DEFAULT 0.0,
    yesterdayCommission REAL NOT NULL DEFAULT 0.0,
    lastActiveDate TEXT NOT NULL DEFAULT '',
    isVipAccount INTEGER NOT NULL DEFAULT 0,
    isLockedAccount INTEGER NOT NULL DEFAULT 0,
    workPermission INTEGER NOT NULL DEFAULT 0,
    completedTasksCount INTEGER NOT NULL DEFAULT 0,
    currentCycleTasks INTEGER NOT NULL DEFAULT 0,
    cycleNumber INTEGER NOT NULL DEFAULT 1,
    cycleApprovedByAdmin INTEGER NOT NULL DEFAULT 0,
    comboOrderStep INTEGER NOT NULL DEFAULT 14,
    cycleStartBalance REAL NOT NULL DEFAULT 30,
    customCombosJson TEXT NOT NULL DEFAULT '[]',
    isDemoAccount INTEGER NOT NULL DEFAULT 0,
    isAgentAccount INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT DEFAULT '',
    updatedAt TEXT DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_users_id ON users(id);
  CREATE INDEX IF NOT EXISTS idx_users_invite ON users(inviteCode);

  CREATE TABLE IF NOT EXISTS deposits (
    id TEXT PRIMARY KEY,
    userId TEXT DEFAULT '',
    userUid TEXT NOT NULL,
    username TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USDT',
    protocol TEXT NOT NULL DEFAULT 'TRC-20',
    depositAddress TEXT DEFAULT '',
    txid TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    balanceCredited INTEGER NOT NULL DEFAULT 0,
    creditedAt TEXT DEFAULT NULL,
    createdAt TEXT DEFAULT '',
    reviewedAt TEXT DEFAULT NULL,
    reviewedBy TEXT DEFAULT NULL,
    rejectionReason TEXT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_deposits_userUid ON deposits(userUid);
  CREATE INDEX IF NOT EXISTS idx_deposits_status ON deposits(status);

  CREATE TABLE IF NOT EXISTS orders (
    orderNo TEXT PRIMARY KEY,
    orderId TEXT NOT NULL,
    userUid TEXT NOT NULL,
    userId TEXT DEFAULT '',
    username TEXT DEFAULT '',
    platform TEXT NOT NULL DEFAULT 'Amazon',
    vipTier TEXT NOT NULL DEFAULT 'VIP 1',
    productTitle TEXT NOT NULL DEFAULT 'Matched Retail Order',
    orderAmount REAL NOT NULL DEFAULT 0,
    commission REAL NOT NULL DEFAULT 0,
    expectedIncome REAL NOT NULL DEFAULT 0,
    isComboOrder INTEGER NOT NULL DEFAULT 0,
    comboStepNumber INTEGER NOT NULL DEFAULT 0,
    requiredBalance REAL DEFAULT NULL,
    comboDepositPercent REAL DEFAULT NULL,
    comboCommissionPercent REAL DEFAULT NULL,
    requiredDepositDeficit REAL DEFAULT NULL,
    depositAddress TEXT DEFAULT NULL,
    itemsJson TEXT NOT NULL DEFAULT '[]',
    balanceBefore REAL DEFAULT NULL,
    balanceAfter REAL DEFAULT NULL,
    taskNumber INTEGER DEFAULT 0,
    cycleNumber INTEGER DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'completed',
    createdAt TEXT DEFAULT '',
    completedAt TEXT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_userUid ON orders(userUid);
  CREATE INDEX IF NOT EXISTS idx_orders_orderId ON orders(orderId);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

  CREATE TABLE IF NOT EXISTS combo_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    targetUserUid TEXT DEFAULT NULL,
    vipLevel INTEGER NOT NULL DEFAULT 1,
    cycleNumber INTEGER NOT NULL DEFAULT 1,
    slotIndex INTEGER DEFAULT NULL,
    stepNumber INTEGER NOT NULL,
    requiredPercent REAL NOT NULL,
    commissionPercent REAL NOT NULL,
    customOrderAmount REAL DEFAULT NULL,
    customDepositAmount REAL DEFAULT NULL,
    customCommissionAmount REAL DEFAULT NULL,
    isCustomOverride INTEGER DEFAULT NULL,
    isCustom INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_combo_rules_uid ON combo_rules(targetUserUid);

  CREATE TABLE IF NOT EXISTS withdrawals (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    userUid TEXT DEFAULT '',
    username TEXT DEFAULT '',
    amount REAL NOT NULL,
    userBalanceAtRequest REAL NOT NULL DEFAULT 0,
    isHighBalanceTaxApplied INTEGER NOT NULL DEFAULT 0,
    taxPercent REAL NOT NULL DEFAULT 0,
    taxAmount REAL NOT NULL DEFAULT 0,
    feePercent REAL NOT NULL DEFAULT 5,
    feeAmount REAL NOT NULL DEFAULT 0,
    netAmount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USDT',
    walletAddress TEXT NOT NULL,
    protocol TEXT NOT NULL DEFAULT 'TRC-20',
    status TEXT NOT NULL DEFAULT 'pending',
    adminRemarks TEXT DEFAULT '',
    rejectionReason TEXT DEFAULT NULL,
    reviewedAt TEXT DEFAULT NULL,
    reviewedBy TEXT DEFAULT NULL,
    refunded INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_withdrawals_userId ON withdrawals(userId);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    userUid TEXT NOT NULL,
    username TEXT NOT NULL,
    sender TEXT NOT NULL,
    adminName TEXT DEFAULT 'Support Agent',
    text TEXT DEFAULT '',
    imageUrl TEXT DEFAULT NULL,
    imageName TEXT DEFAULT NULL,
    timestamp TEXT NOT NULL,
    readByAdmin INTEGER NOT NULL DEFAULT 0,
    readByUser INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_chat_messages_uid ON chat_messages(userUid);
  CREATE INDEX IF NOT EXISTS idx_chat_messages_ts ON chat_messages(timestamp);

  CREATE TABLE IF NOT EXISTS chat_uploads (
    filename TEXT PRIMARY KEY,
    mimeType TEXT NOT NULL,
    dataBase64 TEXT NOT NULL,
    createdAt TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS user_monitoring (
    userUid TEXT PRIMARY KEY,
    username TEXT DEFAULT '',
    lastActiveAt TEXT DEFAULT NULL,
    lastLoginAt TEXT DEFAULT NULL,
    lastIp TEXT DEFAULT NULL,
    locationCountry TEXT DEFAULT NULL,
    locationCity TEXT DEFAULT NULL,
    locationRegion TEXT DEFAULT NULL,
    lastCopiedTrc20At TEXT DEFAULT NULL,
    lastCopiedTrc20Address TEXT DEFAULT NULL,
    copyCount INTEGER NOT NULL DEFAULT 0,
    activePlatform TEXT DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    valueJson TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_notices (
    id TEXT PRIMARY KEY,
    targetUserUid TEXT NOT NULL,
    targetUsername TEXT NOT NULL DEFAULT '',
    senderAdmin TEXT NOT NULL DEFAULT 'Admin',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    eventType TEXT NOT NULL DEFAULT 'message',
    isRead INTEGER NOT NULL DEFAULT 0,
    readAt TEXT DEFAULT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_customer_notices_target ON customer_notices(targetUserUid, isRead);
  CREATE INDEX IF NOT EXISTS idx_customer_notices_created ON customer_notices(createdAt DESC);
`);

// Safely upgrade existing users table without modifying/deleting existing rows
try {
  const existingUserCols = new Set(
    db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
  );
  if (!existingUserCols.has('isAgentAccount')) {
    db.exec('ALTER TABLE users ADD COLUMN isAgentAccount INTEGER NOT NULL DEFAULT 0');
  }
} catch (err) {
  console.warn('SQLite users migration note:', err.message);
}

// Safely upgrade existing withdrawals table without modifying/deleting existing rows
try {
  const existingWdCols = new Set(
    db.prepare('PRAGMA table_info(withdrawals)').all().map((c) => c.name)
  );
  const wdMigrations = [
    ['userUid', "TEXT DEFAULT ''"],
    ['feePercent', 'REAL NOT NULL DEFAULT 5'],
    ['feeAmount', 'REAL NOT NULL DEFAULT 0'],
    ['currency', "TEXT NOT NULL DEFAULT 'USDT'"],
    ['rejectionReason', 'TEXT DEFAULT NULL'],
    ['reviewedAt', 'TEXT DEFAULT NULL'],
    ['reviewedBy', 'TEXT DEFAULT NULL'],
    ['refunded', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of wdMigrations) {
    if (!existingWdCols.has(col)) {
      db.exec(`ALTER TABLE withdrawals ADD COLUMN ${col} ${def}`);
    }
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_withdrawals_userUid ON withdrawals(userUid)');
} catch (err) {
  console.warn('SQLite withdrawals migration note:', err.message);
}

export const normalizeWallet = (w) => {
  if (w && typeof w.walletAddress === 'string' && w.walletAddress.trim().length > 0) {
    return w;
  }
  return null;
};

export const resolveEffectiveTodayCount = (u) => {
  const cycleTasks = typeof u?.currentCycleTasks === 'number' ? u.currentCycleTasks : 0;
  const rawToday =
    typeof u?.todayOrdersCount === 'number'
      ? u.todayOrdersCount
      : typeof u?.todayCompletedCount === 'number'
      ? u.todayCompletedCount
      : 0;
  if (cycleTasks > 0) {
    return Math.max(rawToday, cycleTasks);
  }
  return rawToday;
};

const safeJsonParse = (str, fallback) => {
  if (typeof str !== 'string' || !str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
};

const rowToUser = (row) => {
  if (!row) return null;
  const wallet = normalizeWallet(safeJsonParse(row.walletJson, null));
  const customCombos = safeJsonParse(row.customCombosJson, []);
  const user = {
    id: row.id || 'user_' + row.uid,
    uid: String(row.uid),
    username: row.username,
    password: row.password,
    withdrawalPassword: row.withdrawalPassword || null,
    inviteCode: row.inviteCode || String(row.uid),
    referredBy: row.referredBy || null,
    balance: Number(row.balance || 0),
    frozenBalance: Number(row.frozenBalance || 0),
    vipLevel: Number(row.vipLevel || 0),
    status: row.status || 'active',
    avatarUrl: row.avatarUrl || '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
    wallet,
    taxPaid: row.taxPaid === 1,
    taxAmountPaid: Number(row.taxAmountPaid || 0),
    totalDeposit: typeof row.totalDeposit === 'number' ? row.totalDeposit : 0,
    totalWithdrawal: typeof row.totalWithdrawal === 'number' ? row.totalWithdrawal : 0,
    todayOrdersCount: Number(row.todayOrdersCount || 0),
    todayCompletedCount: Number(row.todayCompletedCount || 0),
    todayCommission: Number(row.todayCommission || 0),
    yesterdayCommission: Number(row.yesterdayCommission || 0),
    lastActiveDate: row.lastActiveDate || '',
    isVipAccount: row.isVipAccount === 1,
    isLockedAccount: row.isLockedAccount === 1,
    workPermission: row.workPermission === 1,
    completedTasksCount: Number(row.completedTasksCount || 0),
    currentCycleTasks: Number(row.currentCycleTasks || 0),
    cycleNumber: typeof row.cycleNumber === 'number' && row.cycleNumber >= 1 ? row.cycleNumber : 1,
    cycleApprovedByAdmin: row.cycleApprovedByAdmin === 1,
    comboOrderStep: Number(row.comboOrderStep || 14),
    cycleStartBalance: typeof row.cycleStartBalance === 'number' ? row.cycleStartBalance : 30,
    customCombos: Array.isArray(customCombos) ? customCombos : [],
    isDemoAccount: row.isDemoAccount === 1 || row.referredBy === 'ADMIN_DEMO',
    isAgentAccount: row.isAgentAccount === 1 || row.referredBy === 'ADMIN_AGENT',
    createdAt: row.createdAt || '',
    updatedAt: row.updatedAt || '',
  };
  const effectiveToday = resolveEffectiveTodayCount(user);
  user.todayOrdersCount = effectiveToday;
  user.todayCompletedCount = effectiveToday;
  return user;
};

const userToParams = (u) => {
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const cleanUid = String(u.uid);
  const walletObj = normalizeWallet(u.wallet);
  const combosArr = Array.isArray(u.customCombos) ? u.customCombos : [];
  return {
    uid: cleanUid,
    id: u.id || 'user_' + cleanUid,
    username: String(u.username || '').trim(),
    password: String(u.password || 'password123'),
    withdrawalPassword: u.withdrawalPassword || null,
    inviteCode: String(u.inviteCode || cleanUid),
    referredBy: u.referredBy || null,
    balance: Number(u.balance || 0),
    frozenBalance: Number(u.frozenBalance || 0),
    vipLevel: Number(u.vipLevel || 0),
    status: u.status || 'active',
    avatarUrl: u.avatarUrl || '/assets/aistudio/a3.f53cf407_cf3e68d0.png',
    walletJson: walletObj ? JSON.stringify(walletObj) : null,
    taxPaid: u.taxPaid === true || u.taxPaid === 1 ? 1 : 0,
    taxAmountPaid: Number(u.taxAmountPaid || 0),
    totalDeposit:
      typeof u.totalDeposit === 'number'
        ? u.totalDeposit
        : Number(u.balance || 0) > 0
        ? Number(u.balance || 0)
        : 0,
    totalWithdrawal: Number(u.totalWithdrawal || 0),
    todayOrdersCount: Number(u.todayOrdersCount || 0),
    todayCompletedCount: Number(u.todayCompletedCount ?? u.todayOrdersCount ?? 0),
    todayCommission: Number(u.todayCommission || 0),
    yesterdayCommission: Number(u.yesterdayCommission || 0),
    lastActiveDate: String(u.lastActiveDate || ''),
    isVipAccount: u.isVipAccount === true || u.isVipAccount === 1 ? 1 : 0,
    isLockedAccount: u.isLockedAccount === true || u.isLockedAccount === 1 ? 1 : 0,
    workPermission: u.workPermission === true || u.workPermission === 1 ? 1 : 0,
    completedTasksCount: Number(u.completedTasksCount || 0),
    currentCycleTasks: Number(u.currentCycleTasks || 0),
    cycleNumber: typeof u.cycleNumber === 'number' && u.cycleNumber >= 1 ? u.cycleNumber : 1,
    cycleApprovedByAdmin: u.cycleApprovedByAdmin === true || u.cycleApprovedByAdmin === 1 ? 1 : 0,
    comboOrderStep: Number(u.comboOrderStep || 14),
    cycleStartBalance: typeof u.cycleStartBalance === 'number' ? u.cycleStartBalance : 30,
    customCombosJson: JSON.stringify(combosArr),
    isDemoAccount: u.isDemoAccount === true || u.isDemoAccount === 1 ? 1 : 0,
    isAgentAccount: u.isAgentAccount === true || u.isAgentAccount === 1 ? 1 : 0,
    createdAt: u.createdAt || nowStr,
    updatedAt: u.updatedAt || nowStr,
  };
};

const rowToDeposit = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId || '',
    userUid: String(row.userUid),
    username: row.username,
    amount: Number(row.amount || 0),
    currency: row.currency || 'USDT',
    protocol: row.protocol || 'TRC-20',
    depositAddress: row.depositAddress || '',
    txid: row.txid,
    status: row.status || 'pending',
    balanceCredited: row.balanceCredited === 1,
    creditedAt: row.creditedAt || undefined,
    createdAt: row.createdAt || '',
    reviewedAt: row.reviewedAt || undefined,
    reviewedBy: row.reviewedBy || undefined,
    rejectionReason: row.rejectionReason || undefined,
  };
};

const rowToOrder = (row) => {
  if (!row) return null;
  const items = safeJsonParse(row.itemsJson, []);
  return {
    id: row.orderId || row.orderNo,
    orderId: row.orderId,
    orderNo: String(row.orderNo),
    userUid: String(row.userUid),
    userId: row.userId || 'user_' + row.userUid,
    username: row.username || '',
    platform: row.platform || 'Amazon',
    vipTier: row.vipTier || 'VIP 1',
    productTitle: row.productTitle || 'Matched Retail Order',
    orderAmount: Number(row.orderAmount || 0),
    commission: Number(row.commission || 0),
    expectedIncome: Number(row.expectedIncome || 0),
    isComboOrder: row.isComboOrder === 1,
    comboStepNumber: Number(row.comboStepNumber || 0),
    requiredBalance: row.requiredBalance ?? undefined,
    comboDepositPercent: row.comboDepositPercent ?? undefined,
    comboCommissionPercent: row.comboCommissionPercent ?? undefined,
    requiredDepositDeficit: row.requiredDepositDeficit ?? undefined,
    depositAddress: row.depositAddress || undefined,
    items: Array.isArray(items) ? items : [],
    balanceBefore: row.balanceBefore ?? undefined,
    balanceAfter: row.balanceAfter ?? undefined,
    taskNumber: Number(row.taskNumber || 0),
    cycleNumber: Number(row.cycleNumber || 1),
    status: row.status || 'completed',
    createdAt: row.createdAt || '',
    completedAt: row.completedAt || undefined,
  };
};

const rowToChat = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    userUid: String(row.userUid),
    username: row.username,
    sender: row.sender,
    adminName: row.adminName || undefined,
    text: row.text || '',
    imageUrl: row.imageUrl || undefined,
    imageName: row.imageName || undefined,
    timestamp: row.timestamp,
    readByAdmin: row.readByAdmin === 1,
    readByUser: row.readByUser === 1,
  };
};

const rowToMonitoring = (row) => {
  if (!row) return null;
  return {
    userUid: String(row.userUid),
    username: row.username || '',
    lastActiveAt: row.lastActiveAt || null,
    lastLoginAt: row.lastLoginAt || null,
    lastIp: row.lastIp || null,
    locationCountry: row.locationCountry || null,
    locationCity: row.locationCity || null,
    locationRegion: row.locationRegion || null,
    lastCopiedTrc20At: row.lastCopiedTrc20At || null,
    lastCopiedTrc20Address: row.lastCopiedTrc20Address || null,
    copyCount: Number(row.copyCount || 0),
    activePlatform: row.activePlatform || null,
  };
};

// Prepared statements
const stmtInsertIgnoreUser = db.prepare(`
  INSERT OR IGNORE INTO users (
    uid, id, username, password, withdrawalPassword, inviteCode, referredBy,
    balance, frozenBalance, vipLevel, status, avatarUrl, walletJson, taxPaid,
    taxAmountPaid, totalDeposit, totalWithdrawal, todayOrdersCount, todayCompletedCount,
    todayCommission, yesterdayCommission, lastActiveDate, isVipAccount, isLockedAccount,
    workPermission, completedTasksCount, currentCycleTasks, cycleNumber,
    cycleApprovedByAdmin, comboOrderStep, cycleStartBalance, customCombosJson,
    isDemoAccount, isAgentAccount, createdAt, updatedAt
  ) VALUES (
    @uid, @id, @username, @password, @withdrawalPassword, @inviteCode, @referredBy,
    @balance, @frozenBalance, @vipLevel, @status, @avatarUrl, @walletJson, @taxPaid,
    @taxAmountPaid, @totalDeposit, @totalWithdrawal, @todayOrdersCount, @todayCompletedCount,
    @todayCommission, @yesterdayCommission, @lastActiveDate, @isVipAccount, @isLockedAccount,
    @workPermission, @completedTasksCount, @currentCycleTasks, @cycleNumber,
    @cycleApprovedByAdmin, @comboOrderStep, @cycleStartBalance, @customCombosJson,
    @isDemoAccount, @isAgentAccount, @createdAt, @updatedAt
  )
`);

const stmtUpsertUser = db.prepare(`
  INSERT INTO users (
    uid, id, username, password, withdrawalPassword, inviteCode, referredBy,
    balance, frozenBalance, vipLevel, status, avatarUrl, walletJson, taxPaid,
    taxAmountPaid, totalDeposit, totalWithdrawal, todayOrdersCount, todayCompletedCount,
    todayCommission, yesterdayCommission, lastActiveDate, isVipAccount, isLockedAccount,
    workPermission, completedTasksCount, currentCycleTasks, cycleNumber,
    cycleApprovedByAdmin, comboOrderStep, cycleStartBalance, customCombosJson,
    isDemoAccount, isAgentAccount, createdAt, updatedAt
  ) VALUES (
    @uid, @id, @username, @password, @withdrawalPassword, @inviteCode, @referredBy,
    @balance, @frozenBalance, @vipLevel, @status, @avatarUrl, @walletJson, @taxPaid,
    @taxAmountPaid, @totalDeposit, @totalWithdrawal, @todayOrdersCount, @todayCompletedCount,
    @todayCommission, @yesterdayCommission, @lastActiveDate, @isVipAccount, @isLockedAccount,
    @workPermission, @completedTasksCount, @currentCycleTasks, @cycleNumber,
    @cycleApprovedByAdmin, @comboOrderStep, @cycleStartBalance, @customCombosJson,
    @isDemoAccount, @isAgentAccount, @createdAt, @updatedAt
  )
  ON CONFLICT(uid) DO UPDATE SET
    id = excluded.id,
    username = excluded.username,
    password = excluded.password,
    withdrawalPassword = excluded.withdrawalPassword,
    inviteCode = excluded.inviteCode,
    referredBy = excluded.referredBy,
    balance = excluded.balance,
    frozenBalance = excluded.frozenBalance,
    vipLevel = excluded.vipLevel,
    status = excluded.status,
    avatarUrl = excluded.avatarUrl,
    walletJson = excluded.walletJson,
    taxPaid = excluded.taxPaid,
    taxAmountPaid = excluded.taxAmountPaid,
    totalDeposit = excluded.totalDeposit,
    totalWithdrawal = excluded.totalWithdrawal,
    todayOrdersCount = excluded.todayOrdersCount,
    todayCompletedCount = excluded.todayCompletedCount,
    todayCommission = excluded.todayCommission,
    yesterdayCommission = excluded.yesterdayCommission,
    lastActiveDate = excluded.lastActiveDate,
    isVipAccount = excluded.isVipAccount,
    isLockedAccount = excluded.isLockedAccount,
    workPermission = excluded.workPermission,
    completedTasksCount = excluded.completedTasksCount,
    currentCycleTasks = excluded.currentCycleTasks,
    cycleNumber = excluded.cycleNumber,
    cycleApprovedByAdmin = excluded.cycleApprovedByAdmin,
    comboOrderStep = excluded.comboOrderStep,
    cycleStartBalance = excluded.cycleStartBalance,
    customCombosJson = excluded.customCombosJson,
    isDemoAccount = excluded.isDemoAccount,
    isAgentAccount = excluded.isAgentAccount,
    updatedAt = excluded.updatedAt
`);

const stmtInsertIgnoreDeposit = db.prepare(`
  INSERT OR IGNORE INTO deposits (
    id, userId, userUid, username, amount, currency, protocol, depositAddress,
    txid, status, balanceCredited, creditedAt, createdAt, reviewedAt, reviewedBy, rejectionReason
  ) VALUES (
    @id, @userId, @userUid, @username, @amount, @currency, @protocol, @depositAddress,
    @txid, @status, @balanceCredited, @creditedAt, @createdAt, @reviewedAt, @reviewedBy, @rejectionReason
  )
`);

const stmtUpsertDeposit = db.prepare(`
  INSERT INTO deposits (
    id, userId, userUid, username, amount, currency, protocol, depositAddress,
    txid, status, balanceCredited, creditedAt, createdAt, reviewedAt, reviewedBy, rejectionReason
  ) VALUES (
    @id, @userId, @userUid, @username, @amount, @currency, @protocol, @depositAddress,
    @txid, @status, @balanceCredited, @creditedAt, @createdAt, @reviewedAt, @reviewedBy, @rejectionReason
  )
  ON CONFLICT(id) DO UPDATE SET
    userId = excluded.userId,
    userUid = excluded.userUid,
    username = excluded.username,
    amount = excluded.amount,
    currency = excluded.currency,
    protocol = excluded.protocol,
    depositAddress = excluded.depositAddress,
    txid = excluded.txid,
    status = excluded.status,
    balanceCredited = excluded.balanceCredited,
    creditedAt = excluded.creditedAt,
    reviewedAt = excluded.reviewedAt,
    reviewedBy = excluded.reviewedBy,
    rejectionReason = excluded.rejectionReason
`);

const stmtUpsertOrder = db.prepare(`
  INSERT INTO orders (
    orderNo, orderId, userUid, userId, username, platform, vipTier, productTitle,
    orderAmount, commission, expectedIncome, isComboOrder, comboStepNumber,
    requiredBalance, comboDepositPercent, comboCommissionPercent, requiredDepositDeficit,
    depositAddress, itemsJson, balanceBefore, balanceAfter, taskNumber, cycleNumber,
    status, createdAt, completedAt
  ) VALUES (
    @orderNo, @orderId, @userUid, @userId, @username, @platform, @vipTier, @productTitle,
    @orderAmount, @commission, @expectedIncome, @isComboOrder, @comboStepNumber,
    @requiredBalance, @comboDepositPercent, @comboCommissionPercent, @requiredDepositDeficit,
    @depositAddress, @itemsJson, @balanceBefore, @balanceAfter, @taskNumber, @cycleNumber,
    @status, @createdAt, @completedAt
  )
  ON CONFLICT(orderNo) DO UPDATE SET
    orderId = excluded.orderId,
    userUid = excluded.userUid,
    userId = excluded.userId,
    username = excluded.username,
    platform = excluded.platform,
    vipTier = excluded.vipTier,
    productTitle = excluded.productTitle,
    orderAmount = excluded.orderAmount,
    commission = excluded.commission,
    expectedIncome = excluded.expectedIncome,
    isComboOrder = excluded.isComboOrder,
    comboStepNumber = excluded.comboStepNumber,
    requiredBalance = COALESCE(excluded.requiredBalance, orders.requiredBalance),
    comboDepositPercent = COALESCE(excluded.comboDepositPercent, orders.comboDepositPercent),
    comboCommissionPercent = COALESCE(excluded.comboCommissionPercent, orders.comboCommissionPercent),
    requiredDepositDeficit = COALESCE(excluded.requiredDepositDeficit, orders.requiredDepositDeficit),
    depositAddress = COALESCE(excluded.depositAddress, orders.depositAddress),
    itemsJson = CASE WHEN excluded.itemsJson != '[]' THEN excluded.itemsJson ELSE orders.itemsJson END,
    balanceBefore = COALESCE(excluded.balanceBefore, orders.balanceBefore),
    balanceAfter = COALESCE(excluded.balanceAfter, orders.balanceAfter),
    taskNumber = CASE WHEN excluded.taskNumber > 0 THEN excluded.taskNumber ELSE orders.taskNumber END,
    cycleNumber = COALESCE(excluded.cycleNumber, orders.cycleNumber),
    status = excluded.status,
    completedAt = COALESCE(excluded.completedAt, orders.completedAt)
`);

// Helper API exported to server.js
export const getAllUsers = () => {
  return db.prepare('SELECT * FROM users').all().map(rowToUser);
};

export const findUserByIdentifier = ({ uid, id, username } = {}) => {
  if (uid) {
    const row = db.prepare('SELECT * FROM users WHERE uid = ?').get(String(uid).trim());
    if (row) return rowToUser(row);
  }
  if (id) {
    const cleanId = String(id).trim();
    const row = db.prepare('SELECT * FROM users WHERE id = ? OR uid = ?').get(cleanId, cleanId);
    if (row) return rowToUser(row);
  }
  if (username) {
    const cleanUname = String(username).trim();
    const row = db.prepare('SELECT * FROM users WHERE lower(username) = lower(?)').get(cleanUname);
    if (row) return rowToUser(row);
  }
  return null;
};

export const findUserForLogin = (identifier) => {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  const row = db
    .prepare('SELECT * FROM users WHERE lower(username) = lower(?) OR uid = ?')
    .get(clean, clean);
  return rowToUser(row);
};

export const findMemberByInviteOrIdentity = (code) => {
  const clean = String(code || '').trim();
  if (!clean) return null;
  const row = db
    .prepare(
      `SELECT * FROM users
       WHERE status != 'frozen'
         AND (upper(inviteCode) = upper(?) OR upper(uid) = upper(?) OR upper(username) = upper(?))`
    )
    .get(clean, clean, clean);
  return rowToUser(row);
};

export const saveUser = (userObj) => {
  const params = userToParams(userObj);
  stmtUpsertUser.run(params);
  return findUserByIdentifier({ uid: params.uid });
};

export const updateUserFields = (identifier, updates = {}) => {
  const current = findUserByIdentifier(
    typeof identifier === 'string'
      ? { uid: identifier, id: identifier }
      : identifier
  );
  if (!current) return null;
  const merged = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
  };
  if ('wallet' in updates) {
    merged.wallet = normalizeWallet(updates.wallet);
  }
  return saveUser(merged);
};

export const getDeletedUserUids = () => {
  try {
    const row = db
      .prepare('SELECT valueJson FROM app_settings WHERE key = ?')
      .get('deleted_user_uids');
    if (row && row.valueJson) {
      const parsed = JSON.parse(row.valueJson);
      if (Array.isArray(parsed)) {
        return new Set(parsed.map((v) => String(v)));
      }
    }
  } catch {}
  return new Set();
};

export const markUserUidDeleted = (uid) => {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  const current = getDeletedUserUids();
  current.add(cleanUid);
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO app_settings (key, valueJson, updatedAt)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      valueJson = excluded.valueJson,
      updatedAt = excluded.updatedAt
  `).run('deleted_user_uids', JSON.stringify(Array.from(current)), nowIso);
};

export const deleteUserCompletely = ({ uid, id, username } = {}) => {
  const tx = db.transaction(() => {
    const target = findUserByIdentifier({ uid, id, username });
    if (!target) {
      return { deleted: false, user: null };
    }

    const targetUid = String(target.uid);
    const targetId = String(target.id || '');

    db.prepare('DELETE FROM users WHERE uid = ?').run(targetUid);
    db.prepare("DELETE FROM deposits WHERE userUid = ? OR (userId != '' AND userId = ?)").run(
      targetUid,
      targetId
    );
    db.prepare("DELETE FROM withdrawals WHERE userUid = ? OR (userId != '' AND userId = ?)").run(
      targetUid,
      targetId
    );
    db.prepare("DELETE FROM orders WHERE userUid = ? OR (userId != '' AND userId = ?)").run(
      targetUid,
      targetId
    );
    db.prepare('DELETE FROM combo_rules WHERE targetUserUid = ?').run(targetUid);
    db.prepare('DELETE FROM chat_messages WHERE userUid = ?').run(targetUid);
    db.prepare('DELETE FROM user_monitoring WHERE userUid = ?').run(targetUid);
    db.prepare('DELETE FROM customer_notices WHERE targetUserUid = ?').run(targetUid);

    markUserUidDeleted(targetUid);

    return { deleted: true, user: target };
  });

  return tx();
};

export const getAllDeposits = () => {
  return db.prepare('SELECT * FROM deposits ORDER BY createdAt DESC').all().map(rowToDeposit);
};

export const getDepositById = (id) => {
  const row = db.prepare('SELECT * FROM deposits WHERE id = ?').get(String(id));
  return rowToDeposit(row);
};

export const upsertDeposit = (dep) => {
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  stmtUpsertDeposit.run({
    id: String(dep.id),
    userId: dep.userId || '',
    userUid: String(dep.userUid || ''),
    username: String(dep.username || ''),
    amount: Number(dep.amount || 0),
    currency: dep.currency || 'USDT',
    protocol: dep.protocol || 'TRC-20',
    depositAddress: dep.depositAddress || '',
    txid: String(dep.txid || ''),
    status: dep.status || 'pending',
    balanceCredited: dep.balanceCredited ? 1 : 0,
    creditedAt: dep.creditedAt || null,
    createdAt: dep.createdAt || nowStr,
    reviewedAt: dep.reviewedAt || null,
    reviewedBy: dep.reviewedBy || null,
    rejectionReason: dep.rejectionReason || null,
  });
  return getDepositById(dep.id);
};

export const getOrders = (userUid = null) => {
  if (userUid) {
    return db
      .prepare('SELECT * FROM orders WHERE userUid = ? ORDER BY rowid DESC')
      .all(String(userUid))
      .map(rowToOrder);
  }
  return db.prepare('SELECT * FROM orders ORDER BY rowid DESC').all().map(rowToOrder);
};

export const findOrderByIdOrNo = ({ orderId, orderNo } = {}) => {
  if (orderNo) {
    const r = db.prepare('SELECT * FROM orders WHERE orderNo = ?').get(String(orderNo));
    if (r) return rowToOrder(r);
  }
  if (orderId) {
    const r = db.prepare('SELECT * FROM orders WHERE orderId = ?').get(String(orderId));
    if (r) return rowToOrder(r);
  }
  return null;
};

export const upsertOrder = (order) => {
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const ordNo = String(order.orderNo || order.orderNumber || 'ORD' + Date.now());
  const ordId = String(order.orderId || order.id || 'ord_' + Date.now());
  stmtUpsertOrder.run({
    orderNo: ordNo,
    orderId: ordId,
    userUid: String(order.userUid || order.userId || ''),
    userId: String(order.userId || ''),
    username: String(order.username || ''),
    platform: order.platform || 'Amazon',
    vipTier: order.vipTier || 'VIP 1',
    productTitle: order.productTitle || 'Matched Retail Order',
    orderAmount: Number(order.orderAmount ?? order.productPrice ?? 0),
    commission: Number(order.commission || 0),
    expectedIncome: Number(order.expectedIncome || 0),
    isComboOrder: order.isComboOrder || order.isCombo ? 1 : 0,
    comboStepNumber: Number(order.comboStepNumber ?? order.comboStep ?? 0),
    requiredBalance:
      typeof order.requiredBalance === 'number' ? order.requiredBalance : null,
    comboDepositPercent:
      typeof order.comboDepositPercent === 'number' ? order.comboDepositPercent : null,
    comboCommissionPercent:
      typeof order.comboCommissionPercent === 'number' ? order.comboCommissionPercent : null,
    requiredDepositDeficit:
      typeof order.requiredDepositDeficit === 'number' ? order.requiredDepositDeficit : null,
    depositAddress: order.depositAddress || null,
    itemsJson: JSON.stringify(Array.isArray(order.items) ? order.items : []),
    balanceBefore: typeof order.balanceBefore === 'number' ? order.balanceBefore : null,
    balanceAfter: typeof order.balanceAfter === 'number' ? order.balanceAfter : null,
    taskNumber: Number(order.taskNumber || 0),
    cycleNumber: Number(order.cycleNumber || 1),
    status: order.status || 'completed',
    createdAt: order.createdAt || nowStr,
    completedAt: order.completedAt || null,
  });
  return findOrderByIdOrNo({ orderNo: ordNo });
};

export const clearIncompleteOrdersForUser = (userUid, exceptOrderNo = null) => {
  if (exceptOrderNo) {
    db.prepare(
      "DELETE FROM orders WHERE userUid = ? AND status = 'incomplete' AND orderNo != ?"
    ).run(String(userUid), String(exceptOrderNo));
  } else {
    db.prepare("DELETE FROM orders WHERE userUid = ? AND status = 'incomplete'").run(
      String(userUid)
    );
  }
};

export const getComboRules = () => {
  return db
    .prepare('SELECT * FROM combo_rules ORDER BY stepNumber ASC')
    .all()
    .map((r) => ({
      id: r.id,
      targetUserUid: r.targetUserUid,
      vipLevel: r.vipLevel,
      cycleNumber: r.cycleNumber,
      slotIndex: r.slotIndex ?? undefined,
      stepNumber: r.stepNumber,
      requiredPercent: r.requiredPercent,
      commissionPercent: r.commissionPercent,
      customOrderAmount: r.customOrderAmount ?? undefined,
      customDepositAmount: r.customDepositAmount ?? undefined,
      customCommissionAmount: r.customCommissionAmount ?? undefined,
      isCustomOverride: r.isCustomOverride === null ? undefined : r.isCustomOverride === 1,
      isCustom: r.isCustom === 1,
      createdAt: r.createdAt,
    }));
};

export const replaceComboRulesForUser = (targetUserUid, customCombos) => {
  const tx = db.transaction((uid, combos) => {
    db.prepare('DELETE FROM combo_rules WHERE targetUserUid = ?').run(String(uid));
    const ins = db.prepare(`
      INSERT INTO combo_rules (
        targetUserUid, vipLevel, cycleNumber, slotIndex, stepNumber,
        requiredPercent, commissionPercent, customOrderAmount,
        customDepositAmount, customCommissionAmount, isCustomOverride, isCustom, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    for (const c of combos) {
      ins.run(
        String(uid),
        Number(c.vipLevel || 1),
        Number(c.cycleNumber || 1),
        typeof c.slotIndex === 'number' ? c.slotIndex : null,
        Number(c.stepNumber),
        Number(c.requiredPercent || 0),
        Number(c.commissionPercent || 0),
        typeof c.customOrderAmount === 'number' ? c.customOrderAmount : null,
        typeof c.customDepositAmount === 'number' ? c.customDepositAmount : null,
        typeof c.customCommissionAmount === 'number' ? c.customCommissionAmount : null,
        c.isCustomOverride !== false ? 1 : 0,
        1,
        nowStr
      );
    }
  });
  tx(targetUserUid, customCombos);
};

const rowToWithdrawal = (row) => {
  if (!row) return null;
  const amount = Number(row.amount || 0);
  const feePct =
    typeof row.feePercent === 'number' && row.feePercent > 0
      ? row.feePercent
      : typeof row.taxPercent === 'number' && row.taxPercent > 0
      ? row.taxPercent
      : 5;
  const feeAmt =
    typeof row.feeAmount === 'number' && row.feeAmount > 0
      ? row.feeAmount
      : typeof row.taxAmount === 'number' && row.taxAmount > 0
      ? row.taxAmount
      : Number((amount * (feePct / 100)).toFixed(4));
  const netAmt =
    typeof row.netAmount === 'number' && row.netAmount > 0
      ? row.netAmount
      : Number((amount - feeAmt).toFixed(4));
  const rawUid = String(row.userUid || row.userId || '').trim();
  const resolvedUid = rawUid.startsWith('user_') ? rawUid.slice(5) : rawUid;
  const resolvedUserId = String(row.userId || '').trim() || (resolvedUid ? 'user_' + resolvedUid : '');

  return {
    id: String(row.id),
    userId: resolvedUserId,
    userUid: resolvedUid,
    username: String(row.username || ''),
    amount,
    feePercent: feePct,
    feeAmount: feeAmt,
    netAmount: netAmt,
    currency: row.currency || 'USDT',
    protocol: row.protocol || 'TRC-20',
    walletAddress: String(row.walletAddress || ''),
    status: row.status || 'pending',
    rejectionReason: row.rejectionReason || (row.adminRemarks ? row.adminRemarks : undefined),
    createdAt: row.createdAt || '',
    reviewedAt: row.reviewedAt || undefined,
    reviewedBy: row.reviewedBy || undefined,
    refunded: row.refunded === 1,
    userBalanceAtRequest: Number(row.userBalanceAtRequest || 0),
    isHighBalanceTaxApplied: row.isHighBalanceTaxApplied === 1,
    taxPercent: Number(row.taxPercent || 0),
    taxAmount: Number(row.taxAmount || 0),
  };
};

export const getAllWithdrawals = () => {
  return db
    .prepare('SELECT * FROM withdrawals ORDER BY createdAt DESC, rowid DESC')
    .all()
    .map(rowToWithdrawal);
};

export const getWithdrawalsByUser = ({ uid, id, username } = {}) => {
  return db
    .prepare(
      `SELECT * FROM withdrawals
       WHERE userUid = ? OR userId = ? OR userId = ? OR lower(username) = lower(?)
       ORDER BY createdAt DESC, rowid DESC`
    )
    .all(String(uid || ''), String(uid || ''), String(id || ''), String(username || ''))
    .map(rowToWithdrawal);
};

export const getWithdrawalById = (id) => {
  const row = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(String(id || '').trim());
  return rowToWithdrawal(row);
};

export const getWithdrawalsForUser = ({ uid, id, username }) => {
  return db
    .prepare(
      `SELECT * FROM withdrawals
       WHERE status != 'rejected'
         AND (userUid = ? OR userId = ? OR userId = ? OR lower(username) = lower(?))`
    )
    .all(String(uid || ''), String(uid || ''), String(id || ''), String(username || ''))
    .map(rowToWithdrawal);
};

const stmtInsertIgnoreWithdrawal = db.prepare(`
  INSERT OR IGNORE INTO withdrawals (
    id, userId, userUid, username, amount, userBalanceAtRequest, isHighBalanceTaxApplied,
    taxPercent, taxAmount, feePercent, feeAmount, netAmount, currency, walletAddress,
    protocol, status, adminRemarks, rejectionReason, reviewedAt, reviewedBy, refunded, createdAt
  ) VALUES (
    @id, @userId, @userUid, @username, @amount, @userBalanceAtRequest, @isHighBalanceTaxApplied,
    @taxPercent, @taxAmount, @feePercent, @feeAmount, @netAmount, @currency, @walletAddress,
    @protocol, @status, @adminRemarks, @rejectionReason, @reviewedAt, @reviewedBy, @refunded, @createdAt
  )
`);

const stmtUpsertWithdrawal = db.prepare(`
  INSERT INTO withdrawals (
    id, userId, userUid, username, amount, userBalanceAtRequest, isHighBalanceTaxApplied,
    taxPercent, taxAmount, feePercent, feeAmount, netAmount, currency, walletAddress,
    protocol, status, adminRemarks, rejectionReason, reviewedAt, reviewedBy, refunded, createdAt
  ) VALUES (
    @id, @userId, @userUid, @username, @amount, @userBalanceAtRequest, @isHighBalanceTaxApplied,
    @taxPercent, @taxAmount, @feePercent, @feeAmount, @netAmount, @currency, @walletAddress,
    @protocol, @status, @adminRemarks, @rejectionReason, @reviewedAt, @reviewedBy, @refunded, @createdAt
  )
  ON CONFLICT(id) DO UPDATE SET
    userId = excluded.userId,
    userUid = excluded.userUid,
    username = excluded.username,
    amount = excluded.amount,
    feePercent = excluded.feePercent,
    feeAmount = excluded.feeAmount,
    netAmount = excluded.netAmount,
    status = excluded.status,
    adminRemarks = excluded.adminRemarks,
    rejectionReason = excluded.rejectionReason,
    reviewedAt = excluded.reviewedAt,
    reviewedBy = excluded.reviewedBy,
    refunded = excluded.refunded
`);

const withdrawalToParams = (rec) => {
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const wdId = String(rec.id || 'wd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
  const amt = Number(rec.amount || 0);
  const feePct = typeof rec.feePercent === 'number' ? rec.feePercent : 5;
  const feeAmt =
    typeof rec.feeAmount === 'number' ? rec.feeAmount : Number((amt * (feePct / 100)).toFixed(4));
  const netAmt =
    typeof rec.netAmount === 'number' ? rec.netAmount : Number((amt - feeAmt).toFixed(4));
  const uidStr = String(rec.userUid || rec.userId || '').replace(/^user_/, '');
  return {
    id: wdId,
    userId: String(rec.userId || (uidStr ? 'user_' + uidStr : '')),
    userUid: uidStr,
    username: String(rec.username || ''),
    amount: amt,
    userBalanceAtRequest: Number(rec.userBalanceAtRequest || 0),
    isHighBalanceTaxApplied: rec.isHighBalanceTaxApplied ? 1 : 0,
    taxPercent: Number(rec.taxPercent || 0),
    taxAmount: Number(rec.taxAmount || 0),
    feePercent: feePct,
    feeAmount: feeAmt,
    netAmount: netAmt,
    currency: String(rec.currency || 'USDT'),
    walletAddress: String(rec.walletAddress || ''),
    protocol: String(rec.protocol || 'TRC-20'),
    status: String(rec.status || 'pending'),
    adminRemarks: String(rec.adminRemarks || rec.rejectionReason || ''),
    rejectionReason: rec.rejectionReason ? String(rec.rejectionReason) : null,
    reviewedAt: rec.reviewedAt ? String(rec.reviewedAt) : null,
    reviewedBy: rec.reviewedBy ? String(rec.reviewedBy) : null,
    refunded: rec.refunded ? 1 : 0,
    createdAt: rec.createdAt || nowStr,
  };
};

export const insertWithdrawalRecord = (rec) => {
  const params = withdrawalToParams(rec);
  stmtUpsertWithdrawal.run(params);
  return getWithdrawalById(params.id);
};

export const upsertWithdrawalRecord = (rec) => {
  const params = withdrawalToParams(rec);
  stmtUpsertWithdrawal.run(params);
  return getWithdrawalById(params.id);
};

export const getChatMessages = (filterUserUid = null) => {
  if (filterUserUid) {
    return db
      .prepare('SELECT * FROM chat_messages WHERE userUid = ? ORDER BY timestamp ASC')
      .all(String(filterUserUid))
      .map(rowToChat);
  }
  return db.prepare('SELECT * FROM chat_messages ORDER BY timestamp ASC').all().map(rowToChat);
};

export const findChatMessageById = (id) => {
  const r = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(String(id));
  return rowToChat(r);
};

export const insertChatMessage = (msg) => {
  db.prepare(`
    INSERT OR IGNORE INTO chat_messages (
      id, userUid, username, sender, adminName, text, imageUrl, imageName,
      timestamp, readByAdmin, readByUser
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(msg.id),
    String(msg.userUid),
    String(msg.username || ''),
    String(msg.sender),
    msg.adminName || null,
    msg.text || '',
    msg.imageUrl || null,
    msg.imageName || null,
    String(msg.timestamp),
    msg.readByAdmin ? 1 : 0,
    msg.readByUser ? 1 : 0
  );
  return findChatMessageById(msg.id);
};

export const markChatMessagesRead = (userUid, reader) => {
  if (reader === 'admin') {
    db.prepare(
      "UPDATE chat_messages SET readByAdmin = 1 WHERE userUid = ? AND sender = 'user' AND readByAdmin = 0"
    ).run(String(userUid));
  } else if (reader === 'user') {
    db.prepare(
      "UPDATE chat_messages SET readByUser = 1 WHERE userUid = ? AND sender = 'admin' AND readByUser = 0"
    ).run(String(userUid));
  }
};

export const saveChatUpload = ({ filename, mimeType, dataBase64 }) => {
  const nowStr = new Date().toISOString();
  db.prepare(`
    INSERT OR REPLACE INTO chat_uploads (filename, mimeType, dataBase64, createdAt)
    VALUES (?, ?, ?, ?)
  `).run(String(filename), String(mimeType), String(dataBase64), nowStr);
};

export const getChatUpload = (filename) => {
  return db.prepare('SELECT * FROM chat_uploads WHERE filename = ?').get(String(filename)) || null;
};

export const getAllMonitoringRecords = () => {
  return db.prepare('SELECT * FROM user_monitoring').all().map(rowToMonitoring);
};

export const getMonitoringRecordByUid = (userUid) => {
  const r = db.prepare('SELECT * FROM user_monitoring WHERE userUid = ?').get(String(userUid));
  return rowToMonitoring(r);
};

export const upsertMonitoringRow = (uid, patch = {}) => {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return null;
  const current = getMonitoringRecordByUid(cleanUid) || { userUid: cleanUid };
  const merged = { ...current, ...patch, userUid: cleanUid };
  db.prepare(`
    INSERT INTO user_monitoring (
      userUid, username, lastActiveAt, lastLoginAt, lastIp, locationCountry,
      locationCity, locationRegion, lastCopiedTrc20At, lastCopiedTrc20Address,
      copyCount, activePlatform
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(userUid) DO UPDATE SET
      username = excluded.username,
      lastActiveAt = excluded.lastActiveAt,
      lastLoginAt = excluded.lastLoginAt,
      lastIp = excluded.lastIp,
      locationCountry = excluded.locationCountry,
      locationCity = excluded.locationCity,
      locationRegion = excluded.locationRegion,
      lastCopiedTrc20At = excluded.lastCopiedTrc20At,
      lastCopiedTrc20Address = excluded.lastCopiedTrc20Address,
      copyCount = excluded.copyCount,
      activePlatform = excluded.activePlatform
  `).run(
    cleanUid,
    merged.username || '',
    merged.lastActiveAt || null,
    merged.lastLoginAt || null,
    merged.lastIp || null,
    merged.locationCountry || null,
    merged.locationCity || null,
    merged.locationRegion || null,
    merged.lastCopiedTrc20At || null,
    merged.lastCopiedTrc20Address || null,
    typeof merged.copyCount === 'number' ? merged.copyCount : 0,
    merged.activePlatform || null
  );
  return getMonitoringRecordByUid(cleanUid);
};

const rowToCustomerNotice = (row) => {
  if (!row) return null;
  return {
    id: String(row.id),
    targetUserUid: String(row.targetUserUid),
    targetUsername: String(row.targetUsername || ''),
    senderAdmin: String(row.senderAdmin || 'Admin'),
    title: String(row.title || ''),
    message: String(row.message || ''),
    eventType: String(row.eventType || 'message'),
    isRead: row.isRead === 1,
    readAt: row.readAt || null,
    createdAt: String(row.createdAt || ''),
  };
};

const resolveNoticeTargetKeys = ({ userUid, userId } = {}) => {
  const keys = new Set();
  const addCandidate = (val) => {
    const clean = String(val || '').trim();
    if (!clean) return;
    keys.add(clean);
    if (clean.startsWith('user_') && clean.length > 5) {
      keys.add(clean.slice(5));
    }
  };

  addCandidate(userUid);
  addCandidate(userId);

  const matchedUser =
    findUserByIdentifier({
      uid: userUid ? String(userUid).trim().replace(/^user_/, '') : undefined,
      id: userId || userUid,
    }) ||
    findUserByIdentifier({
      uid: userId ? String(userId).trim().replace(/^user_/, '') : undefined,
      id: userUid || userId,
    });

  if (matchedUser) {
    addCandidate(matchedUser.uid);
    addCandidate(matchedUser.id);
    keys.add(`user_${matchedUser.uid}`);
  }

  return Array.from(keys);
};

export const insertCustomerNotice = (notice) => {
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const id = String(notice.id || 'ntc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
  db.prepare(`
    INSERT INTO customer_notices (
      id, targetUserUid, targetUsername, senderAdmin, title, message,
      eventType, isRead, readAt, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(notice.targetUserUid),
    String(notice.targetUsername || ''),
    String(notice.senderAdmin || 'Admin'),
    String(notice.title || ''),
    String(notice.message || ''),
    String(notice.eventType || 'message'),
    notice.isRead ? 1 : 0,
    notice.readAt || null,
    notice.createdAt || nowStr
  );
  const row = db.prepare('SELECT * FROM customer_notices WHERE id = ?').get(id);
  return rowToCustomerNotice(row);
};

export const getCustomerNotices = ({ userUid, userId, unreadOnly } = {}) => {
  const hasFilter = Boolean((userUid && String(userUid).trim()) || (userId && String(userId).trim()));
  if (hasFilter) {
    const keys = resolveNoticeTargetKeys({ userUid, userId });
    if (keys.length === 0) return [];
    const placeholders = keys.map(() => '?').join(', ');
    if (unreadOnly) {
      return db
        .prepare(
          `SELECT * FROM customer_notices WHERE targetUserUid IN (${placeholders}) AND isRead = 0 ORDER BY createdAt DESC, rowid DESC`
        )
        .all(...keys)
        .map(rowToCustomerNotice);
    }
    return db
      .prepare(
        `SELECT * FROM customer_notices WHERE targetUserUid IN (${placeholders}) ORDER BY createdAt DESC, rowid DESC`
      )
      .all(...keys)
      .map(rowToCustomerNotice);
  }

  if (unreadOnly) {
    return db
      .prepare('SELECT * FROM customer_notices WHERE isRead = 0 ORDER BY createdAt DESC, rowid DESC')
      .all()
      .map(rowToCustomerNotice);
  }
  return db
    .prepare('SELECT * FROM customer_notices ORDER BY createdAt DESC, rowid DESC')
    .all()
    .map(rowToCustomerNotice);
};

export const markCustomerNoticesRead = ({ userUid, userId, noticeIds } = {}) => {
  const keys = resolveNoticeTargetKeys({ userUid, userId });
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const cleanIds = Array.isArray(noticeIds)
    ? noticeIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];

  if (cleanIds.length > 0) {
    const idPlaceholders = cleanIds.map(() => '?').join(', ');
    if (keys.length > 0) {
      const keyPlaceholders = keys.map(() => '?').join(', ');
      const info = db
        .prepare(
          `UPDATE customer_notices SET isRead = 1, readAt = ? WHERE targetUserUid IN (${keyPlaceholders}) AND id IN (${idPlaceholders})`
        )
        .run(nowStr, ...keys, ...cleanIds);
      return info.changes || 0;
    }
    const info = db
      .prepare(`UPDATE customer_notices SET isRead = 1, readAt = ? WHERE id IN (${idPlaceholders})`)
      .run(nowStr, ...cleanIds);
    return info.changes || 0;
  }

  if (keys.length === 0) return 0;
  const keyPlaceholders = keys.map(() => '?').join(', ');
  const info = db
    .prepare(
      `UPDATE customer_notices SET isRead = 1, readAt = ? WHERE targetUserUid IN (${keyPlaceholders}) AND isRead = 0`
    )
    .run(nowStr, ...keys);
  return info.changes || 0;
};

export const markCustomerNoticeReadById = (id, { userUid, userId } = {}) => {
  const cleanId = String(id || '').trim();
  if (!cleanId) return 0;
  const existing = db.prepare('SELECT id FROM customer_notices WHERE id = ?').get(cleanId);
  if (!existing) return null;
  return markCustomerNoticesRead({ userUid, userId, noticeIds: [cleanId] });
};

export const deleteCustomerNotice = (id) => {
  const cleanId = String(id || '').trim();
  if (!cleanId) return false;
  const info = db.prepare('DELETE FROM customer_notices WHERE id = ?').run(cleanId);
  return (info.changes || 0) > 0;
};

export const runTransaction = (fn) => db.transaction(fn)();

/**
 * Bootstrap SQLite database with legacy JSON files (if present) + initial seed members/deposits.
 * Uses INSERT OR IGNORE so existing SQLite rows are NEVER overwritten.
 */
export const bootstrapDatabase = ({ seededMembers = [], seededDeposits = [], seededWithdrawals = [] }) => {
  const readLegacyJson = (filename) => {
    try {
      const fullPath = path.join(DATA_DIR, filename);
      if (fs.existsSync(fullPath)) {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (err) {
      console.warn(`SQLite migration note (${filename}):`, err.message);
    }
    return [];
  };

  const legacyUsers = readLegacyJson('persistent_users.json');
  const legacyDeposits = readLegacyJson('persistent_deposits.json');
  const legacyOrders = readLegacyJson('persistent_orders.json');
  const legacyChat = readLegacyJson('persistent_chat.json');
  const legacyMonitoring = readLegacyJson('persistent_monitoring.json');

  const tx = db.transaction(() => {
    const deletedUids = getDeletedUserUids();
    for (const u of [...legacyUsers, ...seededMembers]) {
      if (u && u.uid && u.username && !deletedUids.has(String(u.uid))) {
        stmtInsertIgnoreUser.run(userToParams(u));
      }
    }

    const MOCK_SEEDED_DEPOSIT_IDS = [
      'dep_101',
      'dep_102',
      'dep_103',
      'dep_104',
      'dep_105',
      'dep_106',
      'dep_107',
      'dep_108',
      'dep_109',
    ];
    const mockDepositIdSet = new Set(MOCK_SEEDED_DEPOSIT_IDS);

    for (const d of legacyDeposits) {
      if (d && d.id && !mockDepositIdSet.has(String(d.id))) {
        stmtInsertIgnoreDeposit.run({
          id: String(d.id),
          userId: d.userId || '',
          userUid: String(d.userUid || ''),
          username: String(d.username || ''),
          amount: Number(d.amount || 0),
          currency: d.currency || 'USDT',
          protocol: d.protocol || 'TRC-20',
          depositAddress: d.depositAddress || '',
          txid: String(d.txid || ''),
          status: d.status || 'pending',
          balanceCredited: d.status === 'approved' || d.balanceCredited ? 1 : 0,
          creditedAt: d.creditedAt || null,
          createdAt: d.createdAt || '',
          reviewedAt: d.reviewedAt || null,
          reviewedBy: d.reviewedBy || null,
          rejectionReason: d.rejectionReason || null,
        });
      }
    }

    const purgedRow = db
      .prepare('SELECT valueJson FROM app_settings WHERE key = ?')
      .get('mock_deposits_purged_v1');
    if (!purgedRow) {
      const placeholders = MOCK_SEEDED_DEPOSIT_IDS.map(() => '?').join(', ');
      db.prepare(`DELETE FROM deposits WHERE id IN (${placeholders})`).run(...MOCK_SEEDED_DEPOSIT_IDS);
      db.prepare(`
        INSERT INTO app_settings (key, valueJson, updatedAt)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          valueJson = excluded.valueJson,
          updatedAt = excluded.updatedAt
      `).run('mock_deposits_purged_v1', 'true', new Date().toISOString());
    }

    for (const w of seededWithdrawals) {
      if (w && w.id) {
        stmtInsertIgnoreWithdrawal.run(withdrawalToParams(w));
      }
    }

    db.prepare(`
      UPDATE withdrawals
      SET feePercent = 5,
          feeAmount = ROUND(amount * 0.05, 4),
          netAmount = ROUND(amount * 0.95, 4)
      WHERE id IN ('wd_201', 'wd_202', 'wd_203', 'wd_204', 'wd_205')
        AND feePercent = 15
    `).run();

    const existingOrderCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
    if (existingOrderCount === 0) {
      for (const o of legacyOrders) {
        if (o && (o.orderNo || o.orderId)) {
          upsertOrder(o);
        }
      }
    }

    const existingChatCount = db.prepare('SELECT COUNT(*) AS cnt FROM chat_messages').get().cnt;
    if (existingChatCount === 0) {
      for (const m of legacyChat) {
        if (m && m.id && m.userUid) {
          insertChatMessage(m);
        }
      }
    }

    const existingMonCount = db.prepare('SELECT COUNT(*) AS cnt FROM user_monitoring').get().cnt;
    if (existingMonCount === 0) {
      for (const m of legacyMonitoring) {
        if (m && m.userUid) {
          upsertMonitoringRow(m.userUid, m);
        }
      }
    }
  });

  tx();
};

export const closeDatabase = () => {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {}
};

export default db;
