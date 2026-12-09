-- 天机道长 · 数据库 Schema
-- SQLite（轻量、零运维，单实例够用）

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT UNIQUE NOT NULL,           -- UUID v4 鉴权 token
  nickname TEXT,                        -- 用户昵称（可选）
  membership_expire_at TIMESTAMP,       -- 会员到期时间（NULL = 无会员）
  total_paid_cents INTEGER DEFAULT 0,   -- 累计支付（分）
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_token ON users(token);
CREATE INDEX IF NOT EXISTS idx_users_membership ON users(membership_expire_at);

-- 订单表
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,                   -- 订单号（UUID）
  user_id INTEGER NOT NULL,
  product_type TEXT NOT NULL,            -- single / monthly / yearly / tip
  product_name TEXT NOT NULL,            -- 显示名
  amount_cents INTEGER NOT NULL,         -- 金额（分，¥9.9 = 990）
  currency TEXT NOT NULL DEFAULT 'CNY',  -- CNY / USD
  channel TEXT NOT NULL,                 -- hupijiao / lemonsqueezy
  channel_trade_no TEXT,                 -- 渠道侧流水号
  status TEXT NOT NULL DEFAULT 'pending',-- pending / paid / failed / refunded / cancelled
  paid_at TIMESTAMP,
  unlock_granted_at TIMESTAMP,            -- 权益发放时间（幂等闸门，见 spec §6.5）
  expired_at TIMESTAMP,                  -- 单次详批过期时间（7 天）
  client_ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_channel ON orders(channel);
CREATE INDEX IF NOT EXISTS idx_orders_trade_no ON orders(channel_trade_no);

-- 单次详批解锁记录（防止重复使用同一订单号）
CREATE TABLE IF NOT EXISTS unlocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL,
  used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 鉴权日志（脱敏，只记 user_id + ip + action）
CREATE TABLE IF NOT EXISTS auth_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,                  -- login / pay / webhook
  ip TEXT,
  success INTEGER NOT NULL,               -- 0 / 1
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_log_user ON auth_log(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_log_created ON auth_log(created_at);

-- 限流（每用户每分钟 5 次支付创建）
CREATE TABLE IF NOT EXISTS rate_limit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_user_action ON rate_limit(user_id, action, created_at);

-- 许愿池
CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  order_id TEXT,                  -- 关联 orders.id
  amount_cents INTEGER NOT NULL,  -- 投币金额（分）
  category TEXT NOT NULL,         -- 综合 / 事业 / 财运 / 爱情 / 健康 / 学业
  text TEXT NOT NULL,             -- 100 字内
  status TEXT NOT NULL DEFAULT 'cast',  -- cast / fulfilled / hidden
  resonance INTEGER DEFAULT 0,    -- 共鸣数（点赞）
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_wishes_user ON wishes(user_id);
CREATE INDEX IF NOT EXISTS idx_wishes_status ON wishes(status);
CREATE INDEX IF NOT EXISTS idx_wishes_created ON wishes(created_at);

-- 愿望共鸣（点赞）
CREATE TABLE IF NOT EXISTS wish_resonance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wish_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(wish_id, user_id),
  FOREIGN KEY (wish_id) REFERENCES wishes(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_wish_resonance_wish ON wish_resonance(wish_id);

-- 每日免费详批额度（spec §6.3）
-- 不复用 auth_log —— 那张表语义是鉴权日志，混入配额计数会让审计变脏
CREATE TABLE IF NOT EXISTS daily_quota (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  quota_date TEXT NOT NULL,        -- 'YYYY-MM-DD'，统一按 UTC+8 日界
  used INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, quota_date),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_daily_quota_user ON daily_quota(user_id, quota_date);
