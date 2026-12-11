CAMPUSFIND — START HERE

This is a complete beginner-friendly starter project. The frontend and backend are served by the SAME Express server, so there is no separate frontend server and no CORS/session mismatch between localhost ports.

REQUIREMENTS
- Install Node.js LTS (recommended: Node.js 22 LTS).
- VS Code.

START THE PROJECT (Windows)
1. Extract the CampusFind folder.
2. Open VS Code.
3. Choose File > Open Folder and select the extracted CampusFind folder.
4. Open Terminal > New Terminal.
5. Confirm the terminal is inside the CampusFind folder. You should see package.json when you run: dir
6. Run: npm install
7. Run: npm start
8. Wait for: CampusFind running at http://localhost:3000
9. Open your browser and visit: http://localhost:3000

IMPORTANT
- Keep the terminal running while using the website.
- Stop the server with Ctrl+C in that terminal.
- Start it again later with npm start.
- Do NOT open public/index.html directly. Always visit http://localhost:3000.
- Backend health check: http://localhost:3000/api/health

WHAT IS CONNECTED
- Register and login with server-side sessions.
- Passwords are hashed before storage.
- Student records and found-item records are saved in data/campusfind.json.
- Item images are saved in uploads/ (max 3 MB; JPG/PNG/WEBP).
- Create, browse, search, filter, sort, view and delete your own found-item listings.
- Contact number is shown on item details; listings can only be deleted by their owner.
- Kiki is a built-in animated help assistant with quick questions.
- Responsive glass-style layout and floating decorative animations.

TESTING
1. Create an account with a 10-digit phone number and password of at least 8 characters.
2. Log out and log in again.
3. Post a found item with all required details.
4. Refresh the page. The item should still be there.
5. Open the item card to view details/contact.
6. Try deleting it while logged in as its owner.

DATA / SECURITY NOTES
This is a local development project, not production-ready deployment. The JSON data file is suitable for a college prototype and avoids native SQLite build errors on newer Node versions. Before public deployment, use a proper database, HTTPS, a strong SESSION_SECRET, a persistent session store, rate limiting, moderation/reporting, and stricter privacy controls. Do not publish real student phone numbers in a public demo.
