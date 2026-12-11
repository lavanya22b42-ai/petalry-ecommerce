# Petalry v2 – E-Commerce (Node + Express + MongoDB)
Run: npm install → npm start → http://localhost:3000
Admin: admin@petalry.com / admin123
.env: MONGO_URI, JWT_SECRET, SMTP_USER (gmail), SMTP_PASS (gmail app password)

## Deploy (Render + MongoDB Atlas, both free)
1. Push project to GitHub (.env is ignored)
2. Atlas: create free cluster → Database Access user → Network Access allow 0.0.0.0/0 → copy connection string
3. render.com → New Web Service → pick repo → Build: npm install → Start: npm start
4. Environment tab: add MONGO_URI, JWT_SECRET, SMTP_USER, SMTP_PASS
5. Deploy → you get https://your-app.onrender.com
