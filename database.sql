CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  avatar_url VARCHAR(255),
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
  user_id VARCHAR(64) NOT NULL,
  plan_id VARCHAR(64) NOT NULL,
  status VARCHAR(40) DEFAULT 'active',
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (plan_id) REFERENCES plans(id)
);

CREATE TABLE watchlist (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  title_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (title_id) REFERENCES titles(id)
);

INSERT INTO plans (id, name, price, duration_days, devices, quality) VALUES
('plan_1_month', '1 Month', 99.00, 30, 1, 'HD'),
('plan_3_months', '3 Months', 249.00, 90, 2, 'Full HD'),
('plan_1_year', '1 Year', 799.00, 365, 4, '4K');

INSERT INTO titles (id, title, type, category, description, poster_url, trailer_url, video_url, is_premium) VALUES
('title_spotlight', 'INDFLIXS Logo Video', 'videos', 'videos', 'Official logo animation', 'indflixs-logo.png', '', 'uploads/indflixs-logo-video.mp4', FALSE),
('title_city_hearts', 'City Hearts', 'romance', 'romance', 'Modern romance stream', '', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '', TRUE),
('title_little_heroes', 'Little Heroes', 'kids', 'kids', 'Kids adventure stream', '', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '', FALSE);
