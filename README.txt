SKILLSWAP — MYSQL WEBSITE VERSION
Developed by Mary Jane C. Valdon

The original SkillSwap NetBeans project and the earlier web design have
been preserved. The login screen now uses the original USTP campus
background, logo and student icon from your supplied NetBeans assets.
The website is connected in code to real MySQL through a Node.js API.
There is NO localStorage data store and no self-registration.

INITIAL ACCOUNTS
  Administrator: admin
  Students: princes, christian, matteo, alex
  Initial password for all five: swap123
  These are the original five SkillSwap accounts. The SQL setup creates
  them in MySQL with individually salted password hashes, as well as the
  original example categories, skills and exchanges. Login works after
  the database and server are running. Use these passwords for classroom
  testing only; reset all passwords before sharing a public site or
  saving actual student records.

QUICK START — XAMPP / SAME WI-FI (Windows)
1. Install Node.js 22+ if not installed.
2. Extract this ZIP (do not open index.html directly).
3. Open XAMPP Control Panel and start MySQL.
4. Double-click SETUP_LAN.bat in the extracted folder.
   This installs the server dependency, creates a NEW skillswap_web
   database, imports the tables and five original accounts, creates a
   randomly named local app database user and generates a session secret.
   No existing database or .env is overwritten.
   The automation assumes a default local XAMPP root user without a
   password on port 3306. If yours differs, use the manual steps below.
5. Leave the window and XAMPP running. On the laptop open:
      http://127.0.0.1:8888
   The terminal prints your computer's local network link(s), e.g.
      http://192.168.1.10:8888
   Use the actual link shown in your own terminal on phones and other
   computers connected to the same private Wi-Fi. If Windows asks for
   a firewall allowance, allow Private networks only. Do not open the
   MySQL port or forward the website port on your router to the internet.
   This LAN mode is HTTP; use non-sensitive test data on a trusted network.
   For local computer access only, use SETUP_LOCAL.bat instead.
6. Log in with any of the five accounts above. Account/skill/exchange
   changes are shared by all devices using the same database.

MANUAL XAMPP SETUP (if automatic setup does not work)
1. Start MySQL in XAMPP, open phpMyAdmin and make a NEW empty database
   called skillswap_web. Import database/schema.sql into that database.
   Do not import into your original Java NetBeans database.
2. Create a local database user with SELECT, INSERT, UPDATE and DELETE
   permissions on that database. Choose its own strong password.
3. Copy .env.example to .env. Set MYSQL_HOST=127.0.0.1, MYSQL_PORT=3306,
   MYSQL_DATABASE=skillswap_web, MYSQL_USER and MYSQL_PASSWORD to your
   application database user. MYSQL_SSL=false is permitted for local
   MySQL only. Generate a private random session secret:
      node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   Copy it to SESSION_SECRET in .env. Never put .env in public or GitHub.
4. Open a terminal in the folder containing package.json; run:
      npm install
      npm start
   Open http://127.0.0.1:8888. To use LAN mode after the manual setup,
   run SETUP_LAN.bat. It recognizes an existing .env and will not edit it.

ONLINE NETLIFY WEBSITE — ACCESS FROM ANYWHERE
XAMPP localhost is your own laptop, not a publicly hosted database.
Netlify cannot access MySQL at your laptop's localhost. To deploy this
version to a public Netlify link, use a hosted MySQL or compatible
MariaDB/Percona service with encrypted remote access. Check the plan
cost and limits first. The source is Netlify-ready, but no live cloud
database or website has been provisioned by this ZIP.

1. Create a NEW empty hosted database; import database/schema.sql in
   its SQL console or phpMyAdmin. This sets up the five accounts.
2. Create a NEW private Git repository and upload all extracted source
   files/folders, not the ZIP itself. Do not upload .env or node_modules.
3. On Netlify, Add new project > Import a Git repository; select it.
   The included netlify.toml builds public/ and the API Functions.
   Static Netlify Drop alone cannot run the MySQL API in this ZIP.
4. Add secrets in the new Netlify project's Environment variables,
   available to Functions:
      MYSQL_HOST      hosting provider hostname
      MYSQL_PORT      provider's port (often 3306)
      MYSQL_DATABASE  newly created database name
      MYSQL_USER      app database account
      MYSQL_PASSWORD  database account password (NOT website swap123)
      MYSQL_SSL       true
      MYSQL_CA        provider CA certificate, if required
      SESSION_SECRET  newly generated random secret of 32+ characters
   Or supply MYSQL_URL=mysql://username:encoded_password@host:port/db
   instead of the five MySQL connection credentials. Keep TLS enabled
   for hosted MySQL. Follow provider instructions to configure its CA.
5. Deploy the new project. Sign in on the new Netlify URL with the
   initial accounts. Test on a second device. Do not use the old
   browser-only SkillSwap URL for these new records.

MODULES
Students: Dashboard, My Skills, Explore Skills, Exchange Requests,
My Sessions, Exchange History, Feedback & Ratings, My Profile.
Administrator: Dashboard, Manage Students (add, edit, enable/disable,
reset password), Skill Categories, Manage Skills, Exchange Records,
Reports & Feedback, Activity Logs, Settings.
Forgot password directs a student to the administrator for a password
reset; there is no email recovery or self-registration.
Server-side permissions and signed, expiring sessions protect data;
resetting or disabling an account revokes that account's existing session.

VALIDATION / LIMITATIONS
The SQL schema, five initial accounts and captured write/read SQL
were verified in a local MariaDB compatibility engine; API logic passed
a simulated integration test including user logins from different
sessions, role permissions, account management, skills, categories,
exchange requests, acceptance, completion, ratings and password changes.
Real MySQL socket access, Windows XAMPP launcher execution, actual
hosted deployment, live visual browser rendering and physical-device
testing could not be verified in this test environment. Existing
browser-local or desktop data will not be automatically imported.
