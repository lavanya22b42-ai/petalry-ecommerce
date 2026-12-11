require('dotenv').config();
const express = require('express'), mongoose = require('mongoose'), bcrypt = require('bcryptjs'),
  jwt = require('jsonwebtoken'), cors = require('cors'), path = require('path'), nodemailer = require('nodemailer');
const app = express();
app.use(cors(), express.json(), express.static(path.join(__dirname, 'public')));

// ---------- Models ----------
const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: { type: String, unique: true }, password: String,
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}));
const Product = mongoose.model('Product', new mongoose.Schema({
  name: String, description: String, price: Number, stock: { type: Number, default: 20 },
  category: String, emoji: String, tint: String
}));
const Order = mongoose.model('Order', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  items: [{ product: String, name: String, price: Number, qty: Number }],
  total: Number, address: String, partner: String,
  payment: { method: String, status: String },
  status: { type: String, enum: ['Placed', 'Packed', 'Shipped', 'Delivered'], default: 'Placed' }
}, { timestamps: true }));

// ---------- Mail (Gmail SMTP; skipped safely if not configured) ----------
const mailer = process.env.SMTP_USER ? nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }) : null;
async function sendMail(to, subject, html) {
  if (!mailer) return console.log('[mail skipped - set SMTP_USER and SMTP_PASS in .env]', subject);
  try { await mailer.sendMail({ from: `Petalry <${process.env.SMTP_USER}>`, to, subject, html }); console.log('Mail sent to', to); }
  catch (e) { console.log('Mail error:', e.message); }
}
const mailBody = (title, o) => `<div style="font-family:Arial;max-width:480px;margin:auto;border:2px solid #ffd9e5;border-radius:16px;padding:24px">
  <h2 style="color:#d6336c">🌸 ${title}</h2>
  ${o.items.map(i => `<p>${i.name} × ${i.qty} — ₹${i.price * i.qty}</p>`).join('')}
  <hr><p><b>Total: ₹${o.total}</b></p><p>Payment: ${o.payment.method} (${o.payment.status})</p>
  <p>Delivery by ${o.partner} to ${o.address}</p><p>Status: <b>${o.status}</b></p><p style="color:#999">Thank you for shopping with Petalry.</p></div>`;

// ---------- Auth helpers ----------
const sign = u => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').split(' ')[1], process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Please log in first' }); }
};
const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(400).json({ error: e.message }));

// ---------- Auth routes ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) throw new Error('Name, email and a 6+ character password are required');
  if (await User.findOne({ email })) throw new Error('This email is already registered');
  const u = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.json({ token: sign(u), user: { name: u.name, email: u.email, role: u.role } });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: req.body.email });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) throw new Error('Wrong email or password');
  res.json({ token: sign(u), user: { name: u.name, email: u.email, role: u.role } });
}));

// ---------- Product routes ----------
app.get('/api/products', wrap(async (req, res) => {
  const { q, category } = req.query, f = {};
  if (q) f.name = new RegExp(q, 'i');
  if (category && category !== 'All') f.category = category;
  res.json(await Product.find(f).sort({ createdAt: -1 }));
}));
app.post('/api/products', auth, admin, wrap(async (req, res) => res.json(await Product.create(req.body))));
app.put('/api/products/:id', auth, admin, wrap(async (req, res) => res.json(await Product.findByIdAndUpdate(req.params.id, req.body, { new: true }))));
app.delete('/api/products/:id', auth, admin, wrap(async (req, res) => { await Product.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));

// ---------- Order routes ----------
app.post('/api/orders', auth, wrap(async (req, res) => {
  const { items, address, payment = 'COD', partner = 'Petalry Express', upi } = req.body;
  if (!items?.length || !address) throw new Error('Cart and delivery address are required');
  if (!['COD', 'UPI', 'Card'].includes(payment)) throw new Error('Choose a payment method');
  if (payment === 'UPI' && !/^[\w.\-]{2,}@[\w]{2,}$/.test(upi || '')) throw new Error('Enter a valid UPI ID, like name@upi');
  let total = 0; const lines = [];
  for (const i of items) {            // price comes from DB, never from the client
    const p = await Product.findById(i.id);
    if (!p || p.stock < i.qty) throw new Error(`${p ? p.name : 'Item'} is out of stock`);
    p.stock -= i.qty; await p.save();
    total += p.price * i.qty; lines.push({ product: p._id, name: p.name, price: p.price, qty: i.qty });
  }
  const order = await Order.create({ user: req.user.id, items: lines, total, address, partner,
    payment: { method: payment, status: payment === 'COD' ? 'Pay on delivery' : 'Paid (demo)' } });
  const u = await User.findById(req.user.id);
  sendMail(u.email, 'Your Petalry order is placed 🌸', mailBody('Order confirmed', order));
  res.json(order);
}));
app.get('/api/orders/mine', auth, wrap(async (req, res) => res.json(await Order.find({ user: req.user.id }).sort({ createdAt: -1 }))));
app.get('/api/orders', auth, admin, wrap(async (req, res) => res.json(await Order.find().populate('user', 'name email').sort({ createdAt: -1 }))));
app.put('/api/orders/:id/status', auth, admin, wrap(async (req, res) => {
  const o = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }).populate('user', 'email');
  sendMail(o.user.email, `Your order is now ${o.status}`, mailBody('Order update', o));
  res.json(o);
}));

// ---------- Seed + start ----------
async function seed() {
  if (!(await User.findOne({ role: 'admin' })))
    await User.create({ name: 'Shop Admin', email: 'admin@petalry.com', password: await bcrypt.hash('admin123', 10), role: 'admin' });
  if (!(await Product.countDocuments()))
    await Product.insertMany([
      { name: 'Blush Tulip Bundle', description: '12 soft pink tulips, hand-tied with silk ribbon.', price: 799, category: 'Bouquets', emoji: '🌷', tint: '#ffd1e0' },
      { name: 'Peony Cloud', description: 'Full, fluffy peonies in a ruffled paper wrap.', price: 1299, category: 'Bouquets', emoji: '🌸', tint: '#ffc2d6' },
      { name: 'Red Rose Dozen', description: 'Twelve long-stem roses for the big occasions.', price: 999, category: 'Bouquets', emoji: '🌹', tint: '#ffb3c6' },
      { name: 'Sunny Daisy Pot', description: 'Cheerful potted daisies that last for weeks.', price: 449, category: 'Potted', emoji: '🌼', tint: '#fff0b8' },
      { name: 'Lavender Pot', description: 'Calming scented lavender in a clay pot.', price: 549, category: 'Potted', emoji: '🪻', tint: '#e5d4ff' },
      { name: 'Mini Cactus Trio', description: 'Three tiny cacti. Forgive you for forgetting water.', price: 399, category: 'Potted', emoji: '🌵', tint: '#d7f5d0' },
      { name: 'Birthday Bloom Box', description: 'Mixed flowers in a gift box with a handwritten card.', price: 1499, category: 'Gifts', emoji: '💐', tint: '#ffd6e8' },
      { name: 'Sunflower Joy', description: 'Five bright sunflowers wrapped in kraft paper.', price: 649, category: 'Bouquets', emoji: '🌻', tint: '#ffe9a8' }
    ]);
}
mongoose.connect(process.env.MONGO_URI).then(async () => {
  await seed();
  app.listen(process.env.PORT || 3000, () => console.log('Petalry running → http://localhost:' + (process.env.PORT || 3000)));
}).catch(e => console.error('MongoDB connection failed:', e.message));
