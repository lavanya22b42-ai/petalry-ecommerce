const $ = s => document.querySelector(s), API = '/api';
let token = localStorage.token, user = JSON.parse(localStorage.user || 'null'), products = [], cart = JSON.parse(localStorage.cart || '[]'), cat = 'All', mode = 'login';
const money = n => '₹' + n.toLocaleString('en-IN');
function photoFor(p) {
  const n = p.name.toLowerCase();
  if (n.includes('tulip')) return 'tulip.jpg';
  if (n.includes('peony')) return 'peony.jpg';
  if (n.includes('rose')) return 'rose.jpg';
  if (n.includes('daisy')) return 'daisy.jpg';
  if (n.includes('lavender')) return 'lavender.jpg';
  if (n.includes('cactus')) return 'cactus.jpg';
  if (n.includes('sunflower')) return 'sunflower.jpg';
  return 'giftbox.jpg';
}
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t.t); t.t = setTimeout(() => t.classList.remove('on'), 2600); };
async function api(path, method = 'GET', body) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Something went wrong'); return d;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

// ---------- Falling petals (the one signature motion) ----------
const cv = $('#petals'), cx = cv.getContext('2d'); let P = [];
const fit = () => { cv.width = innerWidth; cv.height = innerHeight; }; fit(); addEventListener('resize', fit);
for (let i = 0; i < 28; i++) P.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 6 + Math.random() * 9, v: .4 + Math.random() * .9, a: Math.random() * 6, w: Math.random() * .03 + .01 });
(function loop() {
  cx.clearRect(0, 0, cv.width, cv.height);
  P.forEach(p => {
    p.y += p.v; p.a += p.w; p.x += Math.sin(p.a) * .8; if (p.y > cv.height + 20) { p.y = -20; p.x = Math.random() * cv.width; }
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = '#ff9fbf99'; cx.beginPath(); cx.ellipse(0, 0, p.s, p.s / 2, 0, 0, 7); cx.fill(); cx.restore();
  });
  requestAnimationFrame(loop);
})();

// ---------- Shop ----------
const load = guard(async () => {
  products = await api(`/products?q=${encodeURIComponent($('#search').value)}&category=${cat}`);
  $('#chips').innerHTML = ['All', 'Bouquets', 'Potted', 'Gifts'].map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
  $('#grid').innerHTML = products.map((p, i) => `<article class="pcard" style="animation-delay:${i * 70}ms">
    <div class="pimg" style="background:${p.tint}"><img src="/images/${photoFor(p)}" style="width:100%;height:100%; object-fit:cover"><i class="tag">${p.stock > 0 ? p.category : 'Sold out'}</i></div>
    <div class="pbody"><h3>${p.name}</h3><p>${p.description}</p><div class="prow"><b>${money(p.price)}</b>
    </div><div class="btns"><button class="more" data-id="${p._id}">View more</button><button class="add" data-id="${p._id}" ${p.stock < 1 ? 'disabled' : ''}>Add to cart</button></div></div></article>`).join('') || '<p class="empty">No flowers match that search.</p>';
});
$('#chips').onclick = e => { if (e.target.dataset.c) { cat = e.target.dataset.c; load(); } };
let st; $('#search').oninput = () => { clearTimeout(st); st = setTimeout(load, 300); };
$('#grid').onmousemove = e => {
  const c = e.target.closest('.pcard'); if (!c) return; const r = c.getBoundingClientRect();
  c.style.transform = `perspective(700px) rotateY(${((e.clientX - r.left) / r.width - .5) * 10}deg) rotateX(${-((e.clientY - r.top) / r.height - .5) * 10}deg)`;
};
$('#grid').onmouseout = e => { const c = e.target.closest('.pcard'); if (c) c.style.transform = ''; };
function addToCart(p, el) {
  const it = cart.find(x => x.id === p._id);
  it ? it.qty++ : cart.push({ id: p._id, name: p.name, price: p.price, emoji: p.emoji, qty: 1 });
  fly(el, p.emoji); saveCart();
}
let current;
$('#grid').onclick = e => {
  const b = e.target.closest('.add'), m = e.target.closest('.more');
  if (b) return addToCart(products.find(x => x._id === b.dataset.id), b);
  if (!m) return;
  const p = current = products.find(x => x._id === m.dataset.id);
  $('#pmImg').textContent = p.emoji; $('#pmImg').style.background = p.tint; $('#pmName').textContent = p.name;
  $('#pmDesc').textContent = p.description; $('#pmPrice').textContent = money(p.price);
  $('#pmStock').textContent = p.stock > 0 ? p.stock + ' in stock' : 'Sold out';
  $('#pModal').classList.add('on'); $('#scrim').classList.add('on');
};
$('#pmAdd').onclick = e => { if (current && current.stock > 0) { addToCart(current, e.target); closeAll(); } };
function fly(from, emoji) {
  const f = document.createElement('div'), a = from.getBoundingClientRect(), t = $('#cartBtn').getBoundingClientRect();
  f.className = 'fly'; f.textContent = emoji; f.style.left = a.left + 'px'; f.style.top = a.top + 'px'; document.body.append(f);
  requestAnimationFrame(() => { f.style.left = t.left + 'px'; f.style.top = t.top + 'px'; f.style.transform = 'scale(.3) rotate(360deg)'; });
  setTimeout(() => { f.remove(); $('#cartBtn').classList.remove('pop'); void $('#cartBtn').offsetWidth; $('#cartBtn').classList.add('pop'); }, 800);
}

// ---------- Cart ----------
function saveCart() {
  localStorage.cart = JSON.stringify(cart);
  $('#cartCount').textContent = cart.reduce((s, i) => s + i.qty, 0);
  $('#cartTotal').textContent = money(cart.reduce((s, i) => s + i.qty * i.price, 0));
  $('#cartItems').innerHTML = cart.map(i => `<div class="citem"><span class="e">${i.emoji}</span><div><b>${i.name}</b><br>${money(i.price)}</div>
    <span class="qty"><button data-d="-1" data-id="${i.id}">−</button>${i.qty}<button data-d="1" data-id="${i.id}">+</button></span></div>`).join('') || '<p class="empty">Your cart is empty.<br>Pick something pretty.</p>';
}
$('#cartItems').onclick = e => { const id = e.target.dataset.id; if (!id) return; const i = cart.find(x => x.id === id); i.qty += +e.target.dataset.d; if (i.qty < 1) cart = cart.filter(x => x !== i); saveCart(); };
const openD = el => { el.classList.add('open', 'on'); $('#scrim').classList.add('on'); };
const closeAll = () => { document.querySelectorAll('.drawer.open,.modal.on,.scrim.on').forEach(e => e.classList.remove('open', 'on')); };
$('#cartBtn').onclick = () => openD($('#drawer')); $('#scrim').onclick = closeAll;
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeAll);
$('#checkout').onclick = guard(async () => {
  if (!token) { closeAll(); return openAuth(); }
  const payment = document.querySelector('input[name=pay]:checked').value;
  if (payment === 'Card' && $('#cardNo').value.replace(/\D/g, '').length < 16) throw new Error('Enter a 16-digit card number');
  await api('/orders', 'POST', { items: cart, address: $('#address').value, payment, partner: $('#partner').value, upi: $('#upi').value });
  cart = []; saveCart(); closeAll(); confetti(); toast('Order placed! 🌸 Confirmation mail sent.'); load();
});

// ---------- Auth ----------
function openAuth() { $('#authModal').classList.add('on'); $('#scrim').classList.add('on'); }
function paintAuth() {
  $('#authBtn').textContent = user ? `Hi, ${user.name.split(' ')[0]} · Log out` : 'Log in';
  $('#ordersLink').hidden = !user; $('#adminLink').hidden = user?.role !== 'admin';
}
$('#authBtn').onclick = () => { if (user) { token = user = null; localStorage.removeItem('token'); localStorage.removeItem('user'); paintAuth(); show('home'); toast('Logged out'); } else openAuth(); };
$('#switchAuth').onclick = e => {
  e.preventDefault(); mode = mode === 'login' ? 'register' : 'login';
  $('#nameField').hidden = mode === 'login'; $('#authTitle').textContent = mode === 'login' ? 'Welcome back' : 'Create your account';
  e.target.textContent = mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in';
};
$('#authForm').onsubmit = guard(async e => {
  e.preventDefault(); const d = await api('/auth/' + mode, 'POST', Object.fromEntries(new FormData(e.target)));
  token = localStorage.token = d.token; user = d.user; localStorage.user = JSON.stringify(user); paintAuth(); closeAll(); toast('Welcome, ' + user.name + ' 🌷');
});

// ---------- Views ----------
function show(v) { ['home', 'ordersView', 'adminView'].forEach(i => $('#' + i).hidden = i !== v); scrollTo(0, 0); }
document.querySelector('.logo').onclick = () => show('home');
document.querySelector('nav a').onclick = () => show('home');
$('#ordersLink').onclick = guard(async e => {
  e.preventDefault(); show('ordersView');
  const o = await api('/orders/mine'); $('#ordersList').innerHTML = o.map(x => `<div class="row"><div><b>${x.items.map(i => i.name + ' ×' + i.qty).join(', ')}</b><small>${new Date(x.createdAt).toLocaleDateString()} · ${x.payment?.method} · ${x.partner} · ${x.address}</small></div><div><b>${money(x.total)}</b> <span class="status">${x.status}</span></div></div>`).join('') || '<p class="empty">No orders yet.</p>';
});
$('#adminLink').onclick = guard(async e => { e.preventDefault(); show('adminView'); adminLoad(); });
async function adminLoad() {
  const [p, o] = await Promise.all([api('/products'), api('/orders')]);
  $('#adminProducts').innerHTML = p.map(x => `<div class="row"><div>${x.emoji} <b>${x.name}</b><small>${money(x.price)} · stock ${x.stock}</small></div><button class="del" data-del="${x._id}">Delete</button></div>`).join('');
  $('#adminOrders').innerHTML = o.map(x => `<div class="row"><div><b>${x.user?.name || 'User'}</b> – ${money(x.total)}<small>${x.items.map(i => i.name + ' ×' + i.qty).join(', ')} · ${x.address}</small></div>
    <select data-oid="${x._id}">${['Placed', 'Packed', 'Shipped', 'Delivered'].map(s => `<option ${s === x.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') || '<p class="empty">No orders yet.</p>';
}
$('#adminProducts').onclick = guard(async e => { if (e.target.dataset.del) { await api('/products/' + e.target.dataset.del, 'DELETE'); adminLoad(); load(); toast('Product deleted'); } });
$('#adminOrders').onchange = guard(async e => { await api(`/orders/${e.target.dataset.oid}/status`, 'PUT', { status: e.target.value }); toast('Status updated'); });
$('#pForm').onsubmit = guard(async e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
  const tints = ['#ffd1e0', '#ffe9a8', '#e5d4ff', '#d7f5d0']; d.tint = tints[Math.floor(Math.random() * 4)];
  await api('/products', 'POST', d); e.target.reset(); adminLoad(); load(); toast('Product added');
});

paintAuth(); saveCart(); load();

// ---------- v2: more motion ----------
// 1. Hero headline drops in letter by letter
let n = 0; document.querySelectorAll('.hero h1').forEach(h => {
  h.innerHTML = h.innerHTML.split('<br>').map(l => l.split(' ').map(w => `<span class="w">${[...w].map(c => `<i style="animation-delay:${400 + n++ * 35}ms">${c}</i>`).join('')}</span>`).join(' ')).join('<br>');
});
// 2. Loader
addEventListener('load', () => setTimeout(() => $('#loader').classList.add('hide'), 900));
// 3. Scroll reveal + count-up numbers
const io = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting) return; en.target.classList.add('in'); io.unobserve(en.target);
  en.target.querySelectorAll('[data-n]').forEach(b => { const to = +b.dataset.n; let c = 0; const t = setInterval(() => { c += Math.ceil(to / 50); if (c >= to) { c = to; clearInterval(t); } b.textContent = c.toLocaleString() + (to > 100 ? '+' : ''); }, 30); });
}), { threshold: .3 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el)); document.querySelector('.shop-head').classList.add('reveal'); io.observe(document.querySelector('.shop-head'));
// 4. Mouse parallax on hero flowers + petal cursor trail
let last = 0; addEventListener('mousemove', e => {
  const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
  document.querySelectorAll('.mini').forEach((m, i) => m.style.translate = `${x * (30 + i * 20)}px ${y * (30 + i * 20)}px`);
  if (Date.now() - last > 70) { last = Date.now(); const t = document.createElement('span'); t.className = 'trail'; t.textContent = '🌸'; t.style.left = e.clientX + 'px'; t.style.top = e.clientY + 'px'; document.body.append(t); setTimeout(() => t.remove(), 1000); }
});
// 5. Button ripple
document.addEventListener('click', e => {
  const b = e.target.closest('.btn,.add'); if (!b) return; const r = document.createElement('span'), d = b.getBoundingClientRect();
  r.className = 'ripple'; r.style.cssText = `width:40px;height:40px;left:${e.clientX - d.left - 20}px;top:${e.clientY - d.top - 20}px`; b.append(r); setTimeout(() => r.remove(), 600);
});
// 6. Confetti after a successful order
function confetti() {
  const c = $('#confetti'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  const bits = Array.from({ length: 120 }, () => ({ x: innerWidth / 2, y: innerHeight * .6, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4, r: Math.random() * 6, e: ['🌸', '🌷', '💖', '✨'][Math.floor(Math.random() * 4)] }));
  let f = 0; (function tick() {
    g.clearRect(0, 0, c.width, c.height);
    bits.forEach(b => { b.x += b.vx; b.y += b.vy; b.vy += .35; g.font = '22px serif'; g.fillText(b.e, b.x, b.y); });
    if (++f < 110) requestAnimationFrame(tick); else g.clearRect(0, 0, c.width, c.height);
  })();
}
// 7. Payment fields + mobile menu
document.querySelectorAll('input[name=pay]').forEach(r => r.onchange = () => {
  $('#upi').hidden = r.value !== 'UPI' || !r.checked; $('#cardBox').hidden = r.value !== 'Card' || !r.checked;
  document.querySelectorAll('input[name=pay]').forEach(x => { if (x.checked) { $('#upi').hidden = x.value !== 'UPI'; $('#cardBox').hidden = x.value !== 'Card'; } });
});
$('#burger').onclick = () => document.querySelector('nav').classList.toggle('open');
document.querySelector('nav').addEventListener('click', () => document.querySelector('nav').classList.remove('open'));
// 8. Skeleton cards while products load
$('#grid').innerHTML = '<div class="shimmer"></div>'.repeat(4);
