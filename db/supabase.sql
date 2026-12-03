CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40),
  password_hash VARCHAR(255),
  avatar_url VARCHAR(255),
  last_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE profiles (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(160) NOT NULL,
  name VARCHAR(120) NOT NULL,
  avatar VARCHAR(120) DEFAULT 'Happy',
  is_kids BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plans (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  duration_days INT NOT NULL,
  devices INT NOT NULL,
  quality VARCHAR(40) DEFAULT 'HD'
);

CREATE TABLE titles (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  type VARCHAR(40) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT,
  poster_url VARCHAR(255),
  trailer_url VARCHAR(255),
  video_url VARCHAR(255),
  is_premium BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subscriptions (
  id VARCHAR(64) PRIMARY KEY,
  user_email VARCHAR(160) NOT NULL,
  plan_id VARCHAR(64) NOT NULL,
  status VARCHAR(40) DEFAULT 'active',
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE watchlist (
  id VARCHAR(64) PRIMARY KEY,
  user_email VARCHAR(160) NOT NULL,
  title_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE thank_you_emails (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(40),
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  html TEXT,
  status VARCHAR(80) DEFAULT 'queued',
  provider_message_id VARCHAR(255),
  delivery_note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE devices (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  type VARCHAR(80),
  last_used VARCHAR(80),
  current BOOLEAN DEFAULT FALSE
);

CREATE TABLE settings (
  id VARCHAR(64) PRIMARY KEY,
  compact_mode BOOLEAN DEFAULT FALSE,
  parental_lock BOOLEAN DEFAULT FALSE,
  language VARCHAR(80) DEFAULT 'English',
  help_center_enabled BOOLEAN DEFAULT TRUE
);
