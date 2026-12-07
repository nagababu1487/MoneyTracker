# Money Tracker

A mobile-friendly money ledger using Java 17 + Spring Boot REST API + React + Supabase PostgreSQL.

## 1. Create the database
1. Create a free project at https://supabase.com.
2. Open Project Settings -> Database and copy the connection string (URI).
3. In Supabase SQL Editor, run `database/schema.sql`.
4. Keep the database password private.

## 2. Run the Java backend in STS
1. Install JDK 17 and Spring Tools 4 (STS).
2. In STS: File -> Import -> Maven -> Existing Maven Projects; select `backend`.
3. Open `backend/src/main/resources/application.properties`.
4. Replace `YOUR_SUPABASE_DB_PASSWORD` and `YOUR_SUPABASE_DB_HOST` using your Supabase connection details. Use the pooler host/port if Supabase gives you one. Keep `sslmode=require`.
5. Right-click project -> Run As -> Spring Boot App.
6. Backend runs at http://localhost:8080.

## 3. Run the React frontend
Install Node.js LTS. Open a terminal in `frontend` and run:
```
npm install
npm run dev
```
Open the URL shown (normally http://localhost:5173).

## 4. First use
Choose Register on the welcome/login screen to create your own username and password. Then sign in.
The total is calculated from saved transactions by the backend. Add money or deduct money; the history and total refresh automatically.
Do not share your password or database connection string.

## 5. Use on your phone
For local testing, connect your phone and computer to the same Wi-Fi. Run Vite with `npm run dev -- --host 0.0.0.0`, then open `http://YOUR_COMPUTER_LAN_IP:5173` on your phone. Change `VITE_API_URL` in `frontend/.env` to `http://YOUR_COMPUTER_LAN_IP:8080` and restart the frontend. Allow ports 5173 and 8080 through your computer firewall.
For access from anywhere, you must deploy the frontend and Java backend to hosting services and configure HTTPS. Free hosting availability and sleep limits change; do not assume the app is permanently online for free.

## Important
- This starter is intended for a personal ledger, not a bank account or payment gateway.
- Supabase Free currently includes a small PostgreSQL database and can pause inactive projects. Check current limits before relying on it for important records.
- Export/backup your records regularly. Free database plans may not include automatic backups.
- The app stores amounts as decimal values and prevents a deduction larger than the available balance.
