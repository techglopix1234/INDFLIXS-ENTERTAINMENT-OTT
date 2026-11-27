CREATE DATABASE IF NOT EXISTS indflixs_ott
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE indflixs_ott;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('member', 'admin') NOT NULL DEFAULT 'member',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_expiry (expires_at),
  INDEX idx_sessions_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(40) NOT NULL,
  avatar_theme VARCHAR(24) NOT NULL DEFAULT 'gold',
  is_kids BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_profiles_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS titles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(180) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  kind ENUM('movie', 'series', 'live') NOT NULL DEFAULT 'movie',
  category VARCHAR(60) NOT NULL DEFAULT 'Featured',
  description TEXT NOT NULL,
  release_year SMALLINT UNSIGNED NOT NULL,
  age_rating VARCHAR(24) NOT NULL DEFAULT 'U/A 13+',
  runtime_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  poster_theme VARCHAR(24) NOT NULL DEFAULT 'amber',
  badge VARCHAR(40) NULL,
  tags VARCHAR(255) NOT NULL DEFAULT '',
  playback_url VARCHAR(2048) NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_titles_public (is_published, kind, category),
  FULLTEXT INDEX idx_titles_search (title, description, tags)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS watchlist (
  profile_id BIGINT UNSIGNED NOT NULL,
  title_id BIGINT UNSIGNED NOT NULL,
  added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (profile_id, title_id),
  CONSTRAINT fk_watchlist_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_title FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS plans (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  price_inr DECIMAL(8,2) NOT NULL,
  billing_period ENUM('month', 'year') NOT NULL DEFAULT 'month',
  description VARCHAR(180) NOT NULL,
  features TEXT NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  plan_id VARCHAR(32) NOT NULL,
  status ENUM('pending', 'active', 'cancelled', 'expired') NOT NULL DEFAULT 'pending',
  payment_provider VARCHAR(40) NULL,
  provider_reference VARCHAR(160) NULL,
  current_period_start DATETIME NULL,
  current_period_end DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subscriptions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES plans(id),
  INDEX idx_subscriptions_user (user_id, status)
) ENGINE=InnoDB;

INSERT INTO titles (slug, title, kind, category, description, release_year, age_rating, runtime_minutes, poster_theme, badge, tags, is_published) VALUES
('the-quiet-crown', 'INDFLIXS Upcoming', 'series', 'Drama', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'amber', 'COMING SOON', 'Drama, Family, Hindi, Marathi', TRUE),
('monsoon-letter', 'INDFLIXS Upcoming', 'movie', 'Romance', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'rose', 'COMING SOON', 'Romance, Drama, Hindi, English', TRUE),
('suryagarh', 'INDFLIXS Upcoming', 'movie', 'Adventure', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'amber', 'COMING SOON', 'Adventure, Family, Hindi, Tamil', TRUE),
('midnight-marine-drive', 'INDFLIXS Upcoming', 'series', 'Mystery', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'violet', 'COMING SOON', 'Mystery, Thriller, Hindi, Telugu', TRUE),
('little-comet-club', 'INDFLIXS Upcoming', 'series', 'Kids', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'teal', 'COMING SOON', 'Kids, Family, Adventure, Hindi, English, Tamil', TRUE),
('raag-of-fire', 'INDFLIXS Upcoming', 'movie', 'Music', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'crimson', 'COMING SOON', 'Music, Romance, Hindi, Bhojpuri', TRUE),
('beyond-the-blue', 'INDFLIXS Upcoming', 'movie', 'Adventure', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'blue', 'COMING SOON', 'Adventure, Family, English, Telugu', TRUE),
('the-last-dossier', 'INDFLIXS Upcoming', 'series', 'Thriller', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'jade', 'COMING SOON', 'Thriller, Mystery, Kannada, Tamil', TRUE),
('rangrez', 'INDFLIXS Upcoming', 'movie', 'Romance', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'rose', 'COMING SOON', 'Romance, Comedy, Bhojpuri, Hindi', TRUE),
('the-green-room', 'INDFLIXS Upcoming', 'live', 'Music', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'teal', 'COMING SOON', 'Live, Music, Hindi, Kannada', TRUE),
('city-of-glass', 'INDFLIXS Upcoming', 'series', 'Drama', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'violet', 'COMING SOON', 'Drama, Romance, Marathi, Kannada', TRUE),
('little-chef-big-dreams', 'INDFLIXS Upcoming', 'movie', 'Kids', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'amber', 'COMING SOON', 'Kids, Family, Comedy, Hindi, Marathi, English', TRUE),
('unbound', 'INDFLIXS Upcoming', 'movie', 'Drama', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'crimson', 'COMING SOON', 'Drama, Sports, Tamil, Telugu', TRUE),
('front-row', 'INDFLIXS Upcoming', 'live', 'Music', 'Release date, cast and programme details will be announced soon.', 2026, 'TBA', 0, 'indigo', 'COMING SOON', 'Live, Music, Bhojpuri, Marathi', TRUE)
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), tags = VALUES(tags), badge = VALUES(badge), is_published = VALUES(is_published);

INSERT INTO plans (id, name, price_inr, billing_period, description, features, sort_order, is_active) VALUES
('silver', 'Silver', 99.00, 'month', 'A lovely way to get started.', 'HD on one screen|Watch across devices|Full story library', 1, TRUE),
('gold', 'Gold', 199.00, 'month', 'For the stories you share.', 'Full HD on two screens|Downloads ready for integration|Profiles for the family|Full story library', 2, TRUE),
('signature', 'Signature', 399.00, 'month', 'A little more room for everyone.', '4K-ready plan tier|Four screens|Kids profiles|Full story library', 3, TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), price_inr = VALUES(price_inr), description = VALUES(description), features = VALUES(features), is_active = VALUES(is_active);
