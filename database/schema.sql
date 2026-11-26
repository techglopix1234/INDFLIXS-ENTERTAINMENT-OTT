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
('the-quiet-crown', 'The Quiet Crown', 'series', 'Drama', 'A reluctant heir returns to a fading palace and finds that the family secret keeping the kingdom together may be the one thing that can bring it down.', 2025, 'U/A 16+', 48, 'amber', 'NEW SEASON', 'Original, Drama, Family', TRUE),
('monsoon-letter', 'Monsoon Letter', 'movie', 'Romance', 'A misplaced letter takes a photographer back to the hill town she left behind, and to a love story she never quite finished.', 2025, 'U/A 13+', 112, 'rose', 'JUST ADDED', 'Romance, Drama, Award', TRUE),
('suryagarh', 'Suryagarh', 'movie', 'Adventure', 'Two estranged sisters cross a sunlit desert to return a family heirloom before the last train leaves the station.', 2024, 'U/A 13+', 124, 'amber', 'TRENDING', 'Adventure, Family, Award', TRUE),
('midnight-marine-drive', 'Midnight at Marine Drive', 'series', 'Mystery', 'One night, three strangers, and a city that remembers more than it lets on.', 2025, 'U/A 16+', 42, 'violet', 'TOP 10', 'Mystery, Drama, Romance', TRUE),
('little-comet-club', 'Little Comet Club', 'series', 'Children', 'A curious group of young friends turns a rooftop telescope into a doorway to big ideas, brave teamwork, and a little cosmic mischief.', 2024, 'U', 22, 'teal', 'FAMILY PICK', 'Kids, Family, Adventure', TRUE),
('raag-of-fire', 'Raag of Fire', 'movie', 'Music', 'A gifted tabla player and a classically trained singer find an unexpected rhythm while saving the music school that raised them.', 2024, 'U/A 13+', 118, 'crimson', NULL, 'Music, Romance, Drama', TRUE),
('beyond-the-blue', 'Beyond the Blue', 'movie', 'Adventure', 'A coastal rescue team follows an impossible signal into deep water and discovers a choice that will change their lives.', 2025, 'U/A 13+', 106, 'blue', 'COMING SOON', 'Adventure, Family', TRUE),
('the-last-dossier', 'The Last Dossier', 'series', 'Thriller', 'A meticulous archivist uncovers a case file that was never meant to be opened, then becomes the only person who can finish the story.', 2023, 'U/A 16+', 46, 'jade', 'AWARD WINNER', 'Thriller, Mystery, Award', TRUE),
('rangrez', 'Rangrez', 'movie', 'Romance', 'A quiet painter and a lively wedding planner make a deal to help one another start over, and accidentally colour in the same future.', 2024, 'U/A 13+', 109, 'rose', NULL, 'Romance, Comedy, Family', TRUE),
('the-green-room', 'The Green Room', 'live', 'Live Shows', 'An intimate live music night with rising voices, stripped-back performances, and a little room for the unexpected.', 2025, 'U/A 13+', 90, 'teal', 'LIVE TONIGHT', 'Live, Music', TRUE),
('city-of-glass', 'City of Glass', 'series', 'Drama', 'A young architect returns home to restore a beloved theatre and begins to see her city, and her own ambitions, differently.', 2024, 'U/A 13+', 44, 'violet', NULL, 'Drama, Romance, Family', TRUE),
('little-chef-big-dreams', 'Little Chef, Big Dreams', 'movie', 'Children', 'A fearless young cook brings a neighbourhood together one inventive lunchbox at a time.', 2023, 'U', 96, 'amber', 'KIDS FAVOURITE', 'Kids, Family, Comedy', TRUE),
('unbound', 'Unbound', 'movie', 'Drama', 'A marathon runner from a small town learns that the finish line means something different to everyone waiting at home.', 2025, 'U/A 13+', 121, 'crimson', NULL, 'Drama, Sports, Award', TRUE),
('front-row', 'Front Row', 'live', 'Live Shows', 'Artists, makers and storytellers share the songs and moments that changed everything in a warm, one-night-only session.', 2025, 'U/A 13+', 75, 'indigo', 'LIVE', 'Live, Music, Interview', TRUE)
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), is_published = VALUES(is_published);

INSERT INTO plans (id, name, price_inr, billing_period, description, features, sort_order, is_active) VALUES
('silver', 'Silver', 99.00, 'month', 'A lovely way to get started.', 'HD on one screen|Watch across devices|Full story library', 1, TRUE),
('gold', 'Gold', 199.00, 'month', 'For the stories you share.', 'Full HD on two screens|Downloads ready for integration|Profiles for the family|Full story library', 2, TRUE),
('signature', 'Signature', 399.00, 'month', 'A little more room for everyone.', '4K-ready plan tier|Four screens|Kids profiles|Full story library', 3, TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), price_inr = VALUES(price_inr), description = VALUES(description), features = VALUES(features), is_active = VALUES(is_active);
