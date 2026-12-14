INSERT INTO profiles (id, email, name, avatar, is_kids, created_at) VALUES
('profile_guest', 'guest@indflixs.local', 'Guest', 'Happy', FALSE, '2026-05-14 00:00:00'),
('profile_kids', 'guest@indflixs.local', 'Kids', 'Star', TRUE, '2026-05-14 00:00:00');

INSERT INTO plans (id, name, price, duration_days, devices, quality) VALUES
('plan_1_month', '1 Month', 79.00, 30, 1, 'HD'),
('plan_3_months', '3 Months', 249.00, 90, 2, 'Full HD'),
('plan_1_year', '1 Year', 799.00, 365, 4, '4K');

INSERT INTO titles (id, title, type, category, description, poster_url, trailer_url, video_url, is_premium) VALUES
('title_spotlight', 'INDFLIXS Logo Video', 'videos', 'videos', 'Official logo animation', 'indflixs-logo.png', '', 'uploads/indflixs-logo-video.mp4', FALSE);

INSERT INTO devices (id, name, type, last_used, current) VALUES
('device_current', 'Chrome Browser on Windows', 'browser', 'Today', TRUE),
('device_mobile', 'Mobile Phone', 'mobile', '11 Days Ago', FALSE),
('device_web', 'Web Browser', 'browser', 'Today', FALSE);

INSERT INTO settings (id, compact_mode, parental_lock, language, help_center_enabled) VALUES
('settings', FALSE, FALSE, 'English', TRUE);
