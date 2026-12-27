-- SkillSwap: import into a NEW, empty MySQL database, not your existing desktop database.
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  role ENUM('Administrator','Student') NOT NULL,
  status ENUM('Active','Disabled') NOT NULL DEFAULT 'Active',
  password VARCHAR(255) NOT NULL,
  session_version INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  removed TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS skills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner VARCHAR(20) NOT NULL,
  title VARCHAR(60) NOT NULL,
  category INT NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  removed TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (owner) REFERENCES users(username),
  FOREIGN KEY (category) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS exchanges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  skill_id INT NOT NULL,
  skill VARCHAR(60) NOT NULL,
  requester VARCHAR(20) NOT NULL,
  provider VARCHAR(20) NOT NULL,
  status ENUM('Pending','Accepted','Completed','Cancelled','Declined') NOT NULL DEFAULT 'Pending',
  scheduled_at DATETIME NOT NULL,
  place VARCHAR(100) NOT NULL,
  message VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (skill_id) REFERENCES skills(id),
  FOREIGN KEY (requester) REFERENCES users(username),
  FOREIGN KEY (provider) REFERENCES users(username),
  INDEX idx_exchange_requester (requester),
  INDEX idx_exchange_provider (provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  exchange_id INT NOT NULL,
  skill VARCHAR(60) NOT NULL,
  reviewer VARCHAR(20) NOT NULL,
  recipient VARCHAR(20) NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(500) NOT NULL,
  at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_review_once UNIQUE(exchange_id,reviewer),
  FOREIGN KEY (exchange_id) REFERENCES exchanges(id),
  FOREIGN KEY (reviewer) REFERENCES users(username),
  FOREIGN KEY (recipient) REFERENCES users(username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  who VARCHAR(20) NOT NULL,
  action VARCHAR(180) NOT NULL,
  at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(who) REFERENCES users(username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key CHAR(64) PRIMARY KEY,
  attempts INT NOT NULL DEFAULT 0,
  window_started TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Original classroom accounts, inserted only into an empty users table.
INSERT INTO users(username,name,role,password)
SELECT initial.username,initial.name,initial.role,initial.password FROM (
  SELECT 'admin' AS username, 'Admin' AS name, 'Administrator' AS role, 'scrypt$4968b4c9debb2238127e294dd3a225e7$4bc7d33ab52025decec2c7244f4925fbc3b3902ea5c8b01fe546715afbde4106aa91762e04ca5eb56a29e42eeb04fbd0e433b4ed84e65a5f9d00f137931e5bbf' AS password
  UNION ALL
  SELECT 'princes' AS username, 'Princes' AS name, 'Student' AS role, 'scrypt$223a71f76dd654b4e5f687f1b191ffce$3111e8e1ee2792f82fd0c59a1f88883ae70e737d56a180f8035bfa0729ab74bacaa52b505435f36866343dc31423a291eb6440d87e3654ac4e4261321f27859a' AS password
  UNION ALL
  SELECT 'christian' AS username, 'Christian' AS name, 'Student' AS role, 'scrypt$efa69b0cc37d00cedbdcc9e48b77bf57$d5e9b077cf717d2042dec941093b58d538e52c5df4d973615b964b74c46571a8ff6eb12b39bfe1ae6920070a3d7de878163e638bcad8c6be688be817e0645b37' AS password
  UNION ALL
  SELECT 'matteo' AS username, 'Matteo' AS name, 'Student' AS role, 'scrypt$5530c3eb51f4587c1b8e88a1ac7de8ba$f87b9d15c6bfca7e9d12bda08870ea0ea3d088f2fbad72243883afe2e8a6fc3d81be2a8d6602dc7b1ac1fd09e38515b7ef9ab6cc84786dcebdbbd73b04fb2867' AS password
  UNION ALL
  SELECT 'alex' AS username, 'Alex' AS name, 'Student' AS role, 'scrypt$ff6c5bfff63e9fb0669a94663ccfa9d3$da5b38907736d480959325ac188ef235d4c7d8654e8b27d3348d63247f2dcb14c17fb3ed1b5b486deaff0862527156b7b057355d19f9f21f33d272618bece7a3' AS password
) AS initial WHERE NOT EXISTS (SELECT 1 FROM users LIMIT 1);
-- Original example skill listings; the setup script only runs on an empty database.
INSERT IGNORE INTO categories(id,name) VALUES (1,'Programming'),(2,'Design'),(3,'Business'),(4,'Mathematics'),(5,'Languages');
INSERT IGNORE INTO skills(id,owner,title,category,description) VALUES
 (1,'princes','Java Programming',1,'Java fundamentals and object-oriented programming.'),
 (2,'alex','Web Development',1,'HTML, CSS and approachable web development basics.'),
 (3,'matteo','Graphic Design',2,'Design foundations and creative layouts.'),
 (4,'christian','Accounting',3,'Basic accounting principles and practice.');
INSERT IGNORE INTO exchanges(id,skill_id,skill,requester,provider,status,scheduled_at,place,message)
 VALUES (1,1,'Java Programming','alex','princes','Pending',UTC_TIMESTAMP()+INTERVAL 2 DAY,'Library',''),
 (2,4,'Accounting','princes','christian','Accepted',UTC_TIMESTAMP()+INTERVAL 1 DAY,'Campus Library',''),
 (3,3,'Graphic Design','princes','matteo','Completed',UTC_TIMESTAMP()-INTERVAL 3 DAY,'Online','');
