# JKB CliQ Transfer Tracker (iPhone Web App)

A mobile-first web application designed for iPhone Safari (and Home Screen PWA) that parses **Jordan Kuwait Bank (JKB)** CliQ SMS messages (English & Arabic), stores your transfer history locally, and exports it to an **Excel worksheet (`.xlsx`)**.

## Features
- **JKB SMS Auto-Parser**: Paste any English or Arabic JKB CliQ SMS to automatically extract direction (Incoming/Outgoing), amount, currency (`JOD`, etc.), sender/recipient, date, time, reference number, and available balance.
- **Excel Export (`.xlsx`)**: One-tap download of a formatted Excel worksheet using SheetJS, plus a UTF-8 CSV fallback.
- **iPhone Shortcuts Integration**: Supports `?sms=<encoded_text>` query parameters so you can trigger an iPhone Shortcuts Automation when an SMS arrives from JKB.
- **Private & Local**: All data stays on your device in `localStorage`.

## Run Locally
```bash
npx serve .
# or
python3 -m http.server 8080
```
Open `http://<your-mac-ip>:8080` in Safari on your iPhone (on the same Wi-Fi), or deploy the folder to GitHub Pages / Netlify / Vercel for anytime access.
