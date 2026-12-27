SKILLSWAP — DOCKER DEPLOYMENT ADD-ON
Copy these files into the existing SkillSwap project root, keeping the
server and scripts subfolders. Replace server/db.cjs with this version.
Upload them to the same GitHub repository (including .gitignore).
Never upload .env or actual credentials.

UBUNTU
In the project folder:
  git pull
  bash setup.sh
  sudo docker compose up -d --build
  sudo docker compose ps
The app should become healthy at http://127.0.0.1:8083.
The database is private in the isolated Docker backend network.

INITIAL LOGIN
Users: admin, princes, christian, matteo, alex.
New initial passwords are generated in .env; inspect them privately with:
  grep '^SKILLSWAP_.*_PASSWORD=' .env
Use the appropriate value after =. Never share a screenshot containing
these passwords. Password changes made in the site are preserved on restart
(the generated values only replace the original seed hashes).
Keep .env secure and backed up. Do not delete it or the database volume.

WINDOWS DOCKER DESKTOP (independent local copy, optional)
In Windows PowerShell at the extracted/updated project folder:
  powershell -ExecutionPolicy Bypass -File .\setup.ps1
  docker compose up -d --build
Open http://127.0.0.1:8083 on the Windows host.
Windows and Ubuntu use separate databases and credentials.

SHARE TEMPORARY LINK
Only after the app is healthy and private credentials are configured:
  nohup cloudflared tunnel --protocol http2 --url http://127.0.0.1:8083 > ~/skillswap-tunnel.log 2>&1 < /dev/null &
After a few seconds:
  grep -oE 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' ~/skillswap-tunnel.log | tail -1
Keep the Ubuntu VM running and connected to the internet. Quick Tunnel
links can change when the tunnel restarts. Use sample data only for demos.
