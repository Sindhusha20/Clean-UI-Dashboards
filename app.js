/* ═══════════════════════════════════════════
   STATE
═══════════════════════════════════════════ */
let currentUser   = null;
let currentTheme  = 'indigo';
let currentPage   = 'home';
let pageHistory   = [];        // navigation stack for ← Back
let isDark        = false;
let stats         = { dashboards:0, requirements:0, charts:0, downloads:0 };
let dashHistory   = [];
let lastDashData  = null;      // store last generated dashboard data

/* ─── Fake Google accounts (demo) ─── */
const googleAccounts = [
  { name:'Alex Kumar',    email:'alex.kumar@gmail.com',    initials:'AK' },
  { name:'Priya Sharma',  email:'priya.sharma@gmail.com',  initials:'PS' },
  { name:'Raj Patel',     email:'raj.patel@gmail.com',     initials:'RP' },
];

/* ─── Fake email/password DB ─── */
const fakeDB = {};

/* ═══════════════════════════════════════════
   UTILS
═══════════════════════════════════════════ */
function getInitials(name) {
  return name.trim().split(' ').map(w=>w[0].toUpperCase()).slice(0,2).join('');
}
function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function isGmail(e) { return e.toLowerCase().endsWith('@gmail.com'); }

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('show');
  setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=>t.classList.add('hidden'),400); }, 2800);
}

function escapeHTML(s) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(s));
  return d.innerHTML;
}

/* ═══════════════════════════════════════════
   GOOGLE MODAL
═══════════════════════════════════════════ */
function openGoogleModal() {
  const list = document.getElementById('gp-accounts');
  list.innerHTML = googleAccounts.map((a,i) => `
    <div class="gp-account-row" onclick="selectGoogleAccount(${i})">
      <div class="gp-acc-avatar">${a.initials}</div>
      <div>
        <div class="gp-acc-name">${a.name}</div>
        <div class="gp-acc-email">${a.email}</div>
      </div>
    </div>
  `).join('');
  document.getElementById('google-modal').classList.remove('hidden');
}

function closeGoogleModal(event) {
  if (!event || event.target === document.getElementById('google-modal')) {
    document.getElementById('google-modal').classList.add('hidden');
  }
}

function selectGoogleAccount(index) {
  const acc = googleAccounts[index];
  document.getElementById('google-modal').classList.add('hidden');
  loginSuccess({ name: acc.name, email: acc.email, initials: acc.initials });
}

function addAnotherAccount() {
  document.getElementById('google-modal').classList.add('hidden');
  const name  = prompt('Enter your name:');
  const email = prompt('Enter your Gmail address:');
  if (name && email && isGmail(email.trim())) {
    const u = { name: name.trim(), email: email.trim().toLowerCase(), initials: getInitials(name.trim()) };
    googleAccounts.push(u);
    loginSuccess(u);
  } else if (email && !isGmail(email.trim())) {
    alert('Please use a Gmail address ending in @gmail.com');
  }
}

/* ═══════════════════════════════════════════
   AUTH — EMAIL/PASSWORD
═══════════════════════════════════════════ */
function togglePw(id, btn) {
  const el = document.getElementById(id);
  el.type = el.type === 'password' ? 'text' : 'password';
  btn.textContent = el.type === 'password' ? 'Show' : 'Hide';
}

function switchForm(which) {
  ['signin','signup'].forEach(f => {
    document.getElementById(f+'-form').classList.remove('active-form');
    document.getElementById(f+'-error').textContent = '';
  });
  document.getElementById(which+'-form').classList.add('active-form');
}

function handleSignIn() {
  const email    = document.getElementById('signin-email').value.trim();
  const password = document.getElementById('signin-password').value;
  const errEl    = document.getElementById('signin-error');
  if (!email)                    { errEl.textContent='📧 Please enter your Gmail.'; return; }
  if (!isValidEmail(email))      { errEl.textContent='📧 Invalid email address.'; return; }
  if (!isGmail(email))           { errEl.textContent='📧 Use a Gmail address (@gmail.com).'; return; }
  if (!password)                 { errEl.textContent='🔒 Please enter your password.'; return; }
  const stored = fakeDB[email.toLowerCase()];
  if (!stored)                   { errEl.textContent='❌ No account found. Sign up first!'; return; }
  if (stored.password !== password) { errEl.textContent='❌ Wrong password. Try again!'; return; }
  errEl.textContent = '';
  loginSuccess({ name: stored.name, email: email.toLowerCase(), initials: getInitials(stored.name) });
}

function handleSignUp() {
  const name     = document.getElementById('signup-name').value.trim();
  const email    = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const errEl    = document.getElementById('signup-error');
  if (!name)                     { errEl.textContent='👤 Please enter your name.'; return; }
  if (!email)                    { errEl.textContent='📧 Please enter your Gmail.'; return; }
  if (!isValidEmail(email))      { errEl.textContent='📧 Invalid email address.'; return; }
  if (!isGmail(email))           { errEl.textContent='📧 Use a Gmail address (@gmail.com).'; return; }
  if (password.length < 6)       { errEl.textContent='🔒 Password must be 6+ characters.'; return; }
  if (fakeDB[email.toLowerCase()]) { errEl.textContent='❌ Account already exists! Sign in.'; return; }
  fakeDB[email.toLowerCase()] = { name, password };
  errEl.textContent = '';
  loginSuccess({ name, email: email.toLowerCase(), initials: getInitials(name) });
}

/* ═══════════════════════════════════════════
   LOGIN / LOGOUT
═══════════════════════════════════════════ */
function loginSuccess(user) {
  currentUser = user;
  // Update all user display spots
  ['su-avatar','sp-avatar','top-avatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = user.initials;
  });
  document.getElementById('su-name').textContent  = user.name;
  document.getElementById('su-email').textContent = user.email;
  document.getElementById('sp-uname').textContent  = user.name;
  document.getElementById('sp-uemail').textContent = user.email;
  document.getElementById('welcome-heading').textContent = 'Hi, ' + user.name.split(' ')[0] + '! 👋';

  // Animate auth → app
  const auth = document.getElementById('auth-screen');
  auth.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
  auth.style.opacity = '0'; auth.style.transform = 'scale(0.97)';
  setTimeout(() => {
    auth.classList.add('hidden');
    const app = document.getElementById('app-screen');
    app.classList.remove('hidden');
    app.style.opacity = '0';
    app.style.transition = 'opacity 0.35s ease';
    setTimeout(() => app.style.opacity = '1', 10);
    showToast('Welcome back, ' + user.name.split(' ')[0] + '! 🎉');
  }, 320);
}

function handleSignOut() {
  currentUser = null;
  stats = { dashboards:0, requirements:0, charts:0, downloads:0 };
  dashHistory = [];
  lastDashData = null;
  pageHistory  = [];

  // Reset forms
  ['signin-email','signin-password','signup-name','signup-email','signup-password']
    .forEach(id => { const el = document.getElementById(id); if(el) el.value=''; });
  ['signin-error','signup-error'].forEach(id => document.getElementById(id).textContent='');
  switchForm('signin');

  // Animate app → auth
  closeSettings();
  const app = document.getElementById('app-screen');
  app.style.transition = 'opacity 0.25s ease';
  app.style.opacity = '0';
  setTimeout(() => {
    app.classList.add('hidden');
    const auth = document.getElementById('auth-screen');
    auth.classList.remove('hidden');
    auth.style.opacity = '0'; auth.style.transform = 'scale(0.97)';
    auth.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    setTimeout(() => { auth.style.opacity='1'; auth.style.transform='scale(1)'; }, 10);
    showPage('home', false);
    updateStats();
  }, 240);
}

/* ═══════════════════════════════════════════
   NAVIGATION
═══════════════════════════════════════════ */
const pageTitles = {
  home:'Home', requirements:'Requirements',
  dashboard:'Clean UI Dashboard', history:'History'
};

function showPage(name, addToHistory=true) {
  if (addToHistory && currentPage !== name) {
    pageHistory.push(currentPage);
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('page-title').textContent = pageTitles[name];

  // Highlight correct nav button
  document.querySelectorAll('.nav-btn').forEach(b => {
    if (b.getAttribute('data-page') === name) b.classList.add('active');
  });

  currentPage = name;

  // Show/hide Back button
  const backBtn = document.getElementById('back-btn');
  if (pageHistory.length > 0 && name !== 'home') {
    backBtn.classList.remove('hidden');
  } else {
    backBtn.classList.add('hidden');
  }
}

function goBack() {
  if (pageHistory.length > 0) {
    const prev = pageHistory.pop();
    showPage(prev, false);
  }
}

/* ═══════════════════════════════════════════
   SETTINGS
═══════════════════════════════════════════ */
function openSettings() {
  document.getElementById('settings-overlay').classList.remove('hidden');
}

function closeSettings(event) {
  if (!event || event.target === document.getElementById('settings-overlay')) {
    document.getElementById('settings-overlay').classList.add('hidden');
  }
}

function toggleDarkMode(checkbox) {
  isDark = checkbox.checked;
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.getElementById('theme-label').textContent = isDark ? 'Dark Mode' : 'Light Mode';
  document.getElementById('theme-quick-btn').textContent = isDark ? '🌙' : '☀️';
  showToast(isDark ? '🌙 Dark mode on' : '☀️ Light mode on');
}

function quickToggleDark() {
  isDark = !isDark;
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.getElementById('dark-mode-toggle').checked = isDark;
  document.getElementById('theme-label').textContent = isDark ? 'Dark Mode' : 'Light Mode';
  document.getElementById('theme-quick-btn').textContent = isDark ? '🌙' : '☀️';
  showToast(isDark ? '🌙 Dark mode on' : '☀️ Light mode on');
}

function setAccent(btn, color) {
  document.querySelectorAll('.accent-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.documentElement.setAttribute('data-accent', color);
  showToast('✨ Accent color updated!');
}

function clearAllData() {
  if (!confirm('Are you sure? This will delete all your dashboards.')) return;
  dashHistory = [];
  stats = { dashboards:0, requirements:0, charts:0, downloads:0 };
  lastDashData = null;
  renderHistory();
  updateStats();
  document.getElementById('dashboard-output').innerHTML = `<div class="empty-state"><div class="empty-icon">❏</div><p>No dashboard yet!<br>Go to <strong>Requirements</strong> and fill in the form.</p><button class="wc-cta" style="margin-top:1rem" onclick="showPage('requirements')">Create Dashboard →</button></div>`;
  document.getElementById('dash-action-bar').classList.add('hidden');
  closeSettings();
  showToast('🗑️ All data cleared');
}

/* ═══════════════════════════════════════════
   THEME
═══════════════════════════════════════════ */
function selectTheme(btn, theme) {
  currentTheme = theme;
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}

/* ═══════════════════════════════════════════
   GENERATE DASHBOARD
═══════════════════════════════════════════ */
const themeColors = {
  indigo:  { main:'#4f46e5', sec:'#7c3aed', ter:'#059669', q:'#d97706', light:'#ede9fe' },
  violet:  { main:'#7c3aed', sec:'#a855f7', ter:'#0284c7', q:'#d97706', light:'#f3e8ff' },
  rose:    { main:'#e11d48', sec:'#f43f5e', ter:'#0284c7', q:'#059669', light:'#fff1f2' },
  emerald: { main:'#059669', sec:'#10b981', ter:'#0284c7', q:'#d97706', light:'#ecfdf5' },
  amber:   { main:'#d97706', sec:'#f59e0b', ter:'#059669', q:'#e11d48', light:'#fffbeb' },
  sky:     { main:'#0284c7', sec:'#0ea5e9', ter:'#059669', q:'#d97706', light:'#e0f2fe' },
};

function generateDashboard() {
  const title        = document.getElementById('dash-title').value.trim();
  const requirements = document.getElementById('requirements').value.trim();
  const errEl        = document.getElementById('form-error');
  const metricCount  = parseInt(document.querySelector('input[name="metricCount"]:checked').value);

  if (!title)        { errEl.textContent='⚠️ Please enter a dashboard title!'; return; }
  if (!requirements) { errEl.textContent='⚠️ Please describe your dashboard!'; return; }
  errEl.textContent = '';

  stats.dashboards++;
  stats.requirements++;
  stats.charts += 2;
  updateStats();

  const userName = currentUser ? currentUser.name : 'You';
  const timestamp = new Date().toLocaleString();
  const data = { name: userName, title, requirements, theme: currentTheme, time: timestamp, metricCount };
  dashHistory.unshift(data);
  lastDashData = data;
  renderHistory();
  renderDashboard(data);
  showPage('dashboard');
  showToast('✅ Dashboard generated!');
}

/* ═══════════════════════════════════════════
   SMART REQUIREMENT READER
   — reads your keywords and builds relevant data
═══════════════════════════════════════════ */
function detectTopic(req) {
  const r = req.toLowerCase();

  // Travel / Trip
  if (/trip|travel|destination|flight|hotel|booking|tour|vacation|holiday|itinerary|passport|visa|airport/.test(r))
    return 'travel';
  // Budget / Finance
  if (/budget|expense|spend|cost|saving|income|profit|loss|finance|money|rupee|dollar|payment|invoice|tax/.test(r))
    return 'finance';
  // Health / Fitness
  if (/health|fitness|workout|exercise|calories|steps|weight|bmi|sleep|heart|diet|gym|run|walk/.test(r))
    return 'health';
  // School / Education
  if (/school|student|grade|marks|subject|exam|class|attendance|teacher|course|study|university|college/.test(r))
    return 'education';
  // Sales / Business
  if (/sales|revenue|customer|order|product|inventory|profit|store|shop|ecommerce|market|deal/.test(r))
    return 'sales';
  // Social Media
  if (/social|instagram|twitter|facebook|followers|likes|post|engagement|viral|content|influencer/.test(r))
    return 'social';
  // HR / Employees
  if (/employee|staff|hr|hire|salary|payroll|attendance|leave|department|team|recruitment/.test(r))
    return 'hr';
  // Food / Restaurant
  if (/food|restaurant|menu|order|delivery|kitchen|recipe|meal|cafe|dish|cuisine/.test(r))
    return 'food';

  return 'general'; // fallback
}

function getTopicContent(topic, req, name, c) {
  const r = req.toLowerCase();

  const templates = {

    travel: {
      barLabel: '✈️ Monthly Trips',
      barXLabels: ['Jan','Feb','Mar','Apr','May','Jun'],
      barValues: [12,18,8,24,16,22],
      pieTitle: '🌍 Top Destinations',
      pieData: [
        { label:'Europe',      pct:32, color:c.main },
        { label:'Asia',        pct:28, color:c.sec  },
        { label:'USA',         pct:22, color:c.ter  },
        { label:'Others',      pct:18, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Trips',        value:(Math.floor(Math.random()*50)+20)+'',     change:'+18%', up:true,  color:c.main, icon:'✈️' },
        { label:'Total Budget Spent', value:'₹'+(Math.floor(Math.random()*90)+10)+'k',change:'+12%', up:true,  color:c.sec,  icon:'💰' },
        { label:'Destinations Visited',value:(Math.floor(Math.random()*20)+5)+'',    change:'+5',   up:true,  color:c.ter,  icon:'📍' },
        { label:'Avg Trip Cost',      value:'₹'+(Math.floor(Math.random()*15)+3)+'k', change:'-8%',  up:false, color:c.q,    icon:'🎫' },
        { label:'Hotels Booked',      value:(Math.floor(Math.random()*40)+10)+'',    change:'+10%', up:true,  color:c.main, icon:'🏨' },
        { label:'Trip Rating',        value:(Math.random()*1+4).toFixed(1)+'/5',     change:'+0.3', up:true,  color:c.sec,  icon:'⭐' },
      ],
      activities: [
        { text:'Flight to Paris booked — ₹42,000',          time:'5 min ago',  color:c.main },
        { text:'Hotel in Goa confirmed for Dec 24',          time:'1 hr ago',   color:c.sec  },
        { text:'Budget alert: 80% of travel fund used',      time:'3 hrs ago',  color:'#d97706' },
        { text:'New destination added: Tokyo 🗼',            time:'Yesterday',  color:c.ter  },
        { text:'Trip report for Manali uploaded',            time:'2 days ago', color:'#a8a8b8' },
      ],
    },

    finance: {
      barLabel: '💰 Monthly Expenses',
      barXLabels: ['Jan','Feb','Mar','Apr','May','Jun'],
      barValues: [32,41,28,55,38,46],
      pieTitle: '📊 Expense Categories',
      pieData: [
        { label:'Rent',        pct:35, color:c.main },
        { label:'Food',        pct:22, color:c.sec  },
        { label:'Transport',   pct:18, color:c.ter  },
        { label:'Others',      pct:25, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Budget',   value:'₹'+(Math.floor(Math.random()*90)+50)+'k', change:'+5%',  up:true,  color:c.main, icon:'💰' },
        { label:'Total Spent',    value:'₹'+(Math.floor(Math.random()*60)+20)+'k', change:'+12%', up:false, color:c.sec,  icon:'💸' },
        { label:'Savings This Month',value:'₹'+(Math.floor(Math.random()*20)+5)+'k',change:'+8%', up:true,  color:c.ter,  icon:'🏦' },
        { label:'Investments',    value:'₹'+(Math.floor(Math.random()*30)+5)+'k',  change:'+20%', up:true,  color:c.q,    icon:'📈' },
        { label:'Pending Bills',  value:(Math.floor(Math.random()*10)+1)+'',       change:'-2',   up:true,  color:c.main, icon:'📄' },
        { label:'Credit Score',   value:(Math.floor(Math.random()*100)+700)+'',    change:'+12',  up:true,  color:c.sec,  icon:'⭐' },
      ],
      activities: [
        { text:'Salary credited — ₹65,000',                 time:'Today',      color:c.main },
        { text:'EMI debited — ₹12,500',                     time:'1 hr ago',   color:'#dc2626' },
        { text:'Grocery expense ₹3,200',                    time:'3 hrs ago',  color:c.sec  },
        { text:'SIP investment of ₹5,000 done',             time:'Yesterday',  color:c.ter  },
        { text:'Budget limit reached for Food category',    time:'2 days ago', color:'#d97706' },
      ],
    },

    health: {
      barLabel: '🏃 Weekly Steps (thousands)',
      barXLabels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      barValues: [8,6,9,7,10,12,5],
      pieTitle: '🍎 Activity Split',
      pieData: [
        { label:'Running',     pct:35, color:c.main },
        { label:'Walking',     pct:28, color:c.sec  },
        { label:'Cycling',     pct:20, color:c.ter  },
        { label:'Rest',        pct:17, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Steps Today',    value:(Math.floor(Math.random()*8)+4)+'k',       change:'+1.2k', up:true,  color:c.main, icon:'👟' },
        { label:'Calories Burned',value:(Math.floor(Math.random()*400)+300)+'',    change:'+80',   up:true,  color:c.sec,  icon:'🔥' },
        { label:'Weight (kg)',    value:(Math.floor(Math.random()*20)+55)+'',      change:'-0.5',  up:true,  color:c.ter,  icon:'⚖️' },
        { label:'Sleep (hrs)',    value:(Math.random()*2+6).toFixed(1)+'',         change:'+0.5',  up:true,  color:c.q,    icon:'😴' },
        { label:'Water (glasses)',value:(Math.floor(Math.random()*4)+5)+'',        change:'+2',    up:true,  color:c.main, icon:'💧' },
        { label:'Heart Rate',     value:(Math.floor(Math.random()*20)+65)+' bpm',  change:'-3',    up:true,  color:c.sec,  icon:'❤️' },
      ],
      activities: [
        { text:'Morning run — 5.2 km completed 🏃',         time:'8:00 AM',    color:c.main },
        { text:'Water goal reached! 8 glasses 💧',          time:'12:30 PM',   color:c.ter  },
        { text:'Workout session — 45 mins 💪',              time:'6:00 PM',    color:c.sec  },
        { text:'Sleep streak: 7 days of 7+ hrs 😴',         time:'Yesterday',  color:c.q    },
        { text:'Weight goal: 2 kg away from target ⚖️',    time:'2 days ago', color:'#a8a8b8' },
      ],
    },

    education: {
      barLabel: '📚 Subject Scores (%)',
      barXLabels: ['Math','Sci','Eng','His','Geo','Art'],
      barValues: [85,72,90,68,78,95],
      pieTitle: '📖 Study Time Split',
      pieData: [
        { label:'Mathematics', pct:30, color:c.main },
        { label:'Science',     pct:25, color:c.sec  },
        { label:'English',     pct:25, color:c.ter  },
        { label:'Others',      pct:20, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Overall Grade',  value:'A+',                                        change:'+1 grade', up:true,  color:c.main, icon:'🎓' },
        { label:'Attendance',     value:(Math.floor(Math.random()*10)+88)+'%',       change:'+3%',   up:true,  color:c.sec,  icon:'📅' },
        { label:'Assignments Done',value:(Math.floor(Math.random()*10)+15)+'/20',   change:'+4',    up:true,  color:c.ter,  icon:'📝' },
        { label:'Avg Score',      value:(Math.floor(Math.random()*15)+75)+'%',      change:'+5%',   up:true,  color:c.q,    icon:'📊' },
        { label:'Study Hours/Day',value:(Math.floor(Math.random()*4)+3)+'h',        change:'+1h',   up:true,  color:c.main, icon:'⏱️' },
        { label:'Rank in Class',  value:'#'+(Math.floor(Math.random()*10)+1),       change:'+3',    up:true,  color:c.sec,  icon:'🏆' },
      ],
      activities: [
        { text:'Math test scored 92/100 🎉',                time:'Today',      color:c.main },
        { text:'Science project submitted',                 time:'2 hrs ago',  color:c.sec  },
        { text:'Attendance marked for today',               time:'9:00 AM',    color:c.ter  },
        { text:'English essay — teacher feedback received', time:'Yesterday',  color:c.q    },
        { text:'Rank improved from #8 to #5 🏆',           time:'Last week',  color:'#a8a8b8' },
      ],
    },

    sales: {
      barLabel: '💼 Monthly Sales (₹k)',
      barXLabels: ['Jan','Feb','Mar','Apr','May','Jun'],
      barValues: [45,62,38,71,55,80],
      pieTitle: '🛒 Product Categories',
      pieData: [
        { label:'Electronics', pct:35, color:c.main },
        { label:'Clothing',    pct:25, color:c.sec  },
        { label:'Food',        pct:22, color:c.ter  },
        { label:'Others',      pct:18, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Revenue',  value:'₹'+(Math.floor(Math.random()*90)+10)+'k', change:'+12%', up:true,  color:c.main, icon:'💰' },
        { label:'Total Customers',value:(Math.floor(Math.random()*900)+100)+'',   change:'+8%',  up:true,  color:c.sec,  icon:'👥' },
        { label:'Orders Today',   value:(Math.floor(Math.random()*90)+10)+'',     change:'-3%',  up:false, color:c.ter,  icon:'📦' },
        { label:'Satisfaction',   value:(Math.random()*1+4).toFixed(1)+'/5',      change:'+0.2', up:true,  color:c.q,    icon:'⭐' },
        { label:'New Signups',    value:(Math.floor(Math.random()*200)+50)+'',    change:'+15%', up:true,  color:c.main, icon:'➕' },
        { label:'Avg Order Value',value:'₹'+(Math.floor(Math.random()*5)+2)+'k', change:'+10%', up:true,  color:c.sec,  icon:'🛒' },
      ],
      activities: [
        { text:'New order #1042 received — ₹8,500',       time:'2 min ago',  color:c.main },
        { text:name.split(' ')[0]+' closed a ₹50k deal!', time:'15 min ago', color:c.sec  },
        { text:'Monthly sales target 85% reached',        time:'1 hr ago',   color:c.ter  },
        { text:'Top product: iPhone 15 — 120 units sold', time:'3 hrs ago',  color:c.q    },
        { text:'Customer review: 4.8 ⭐ average',         time:'5 hrs ago',  color:'#a8a8b8' },
      ],
    },

    social: {
      barLabel: '📱 Weekly Engagement (k)',
      barXLabels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      barValues: [12,18,9,24,31,42,28],
      pieTitle: '🌐 Platform Split',
      pieData: [
        { label:'Instagram', pct:40, color:c.main },
        { label:'YouTube',   pct:28, color:c.sec  },
        { label:'Twitter',   pct:18, color:c.ter  },
        { label:'Others',    pct:14, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Followers', value:(Math.floor(Math.random()*90)+10)+'k',    change:'+1.2k', up:true,  color:c.main, icon:'👥' },
        { label:'Posts This Month',value:(Math.floor(Math.random()*20)+10)+'',     change:'+5',    up:true,  color:c.sec,  icon:'📸' },
        { label:'Avg Likes/Post',  value:(Math.floor(Math.random()*900)+100)+'',   change:'+12%',  up:true,  color:c.ter,  icon:'❤️' },
        { label:'Engagement Rate', value:(Math.random()*3+2).toFixed(1)+'%',       change:'+0.5%', up:true,  color:c.q,    icon:'📊' },
        { label:'Reach This Week', value:(Math.floor(Math.random()*50)+20)+'k',    change:'+30%',  up:true,  color:c.main, icon:'📡' },
        { label:'New Followers',   value:'+'+(Math.floor(Math.random()*500)+100)+'',change:'+20%', up:true,  color:c.sec,  icon:'➕' },
      ],
      activities: [
        { text:'Reel went viral — 50k views in 2 hrs! 🎉',  time:'1 hr ago',   color:c.main },
        { text:'New follower milestone: 10k reached!',       time:'3 hrs ago',  color:c.sec  },
        { text:'Post scheduled for tomorrow 9 AM',           time:'5 hrs ago',  color:c.ter  },
        { text:'Brand collab request received 💼',           time:'Yesterday',  color:c.q    },
        { text:'Story views up 40% this week 📈',           time:'2 days ago', color:'#a8a8b8' },
      ],
    },

    hr: {
      barLabel: '👥 Monthly Headcount',
      barXLabels: ['Jan','Feb','Mar','Apr','May','Jun'],
      barValues: [42,45,44,48,50,53],
      pieTitle: '🏢 Department Split',
      pieData: [
        { label:'Engineering', pct:35, color:c.main },
        { label:'Sales',       pct:25, color:c.sec  },
        { label:'Design',      pct:20, color:c.ter  },
        { label:'Others',      pct:20, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Employees', value:(Math.floor(Math.random()*50)+50)+'',    change:'+3',   up:true,  color:c.main, icon:'👥' },
        { label:'On Leave Today',  value:(Math.floor(Math.random()*10)+1)+'',     change:'-2',   up:true,  color:c.sec,  icon:'🏖️' },
        { label:'New Hires',       value:(Math.floor(Math.random()*10)+2)+'',     change:'+5',   up:true,  color:c.ter,  icon:'➕' },
        { label:'Avg Salary (₹k)', value:(Math.floor(Math.random()*30)+40)+'k',  change:'+8%',  up:true,  color:c.q,    icon:'💰' },
        { label:'Attendance Rate', value:(Math.floor(Math.random()*5)+93)+'%',   change:'+1%',  up:true,  color:c.main, icon:'📅' },
        { label:'Open Positions',  value:(Math.floor(Math.random()*10)+3)+'',    change:'+2',   up:false, color:c.sec,  icon:'📋' },
      ],
      activities: [
        { text:'New hire Rahul joined Engineering today',    time:'9:00 AM',    color:c.main },
        { text:'Payroll processed for all 53 employees',    time:'11:00 AM',   color:c.sec  },
        { text:'Leave request approved for Priya',          time:'1 hr ago',   color:c.ter  },
        { text:'Performance review cycle started Q4',       time:'Yesterday',  color:c.q    },
        { text:'Training completed: 12 employees certified',time:'2 days ago', color:'#a8a8b8' },
      ],
    },

    food: {
      barLabel: '🍽️ Daily Orders',
      barXLabels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      barValues: [65,72,58,80,95,120,110],
      pieTitle: '🍕 Popular Categories',
      pieData: [
        { label:'Main Course', pct:38, color:c.main },
        { label:'Starters',    pct:25, color:c.sec  },
        { label:'Desserts',    pct:20, color:c.ter  },
        { label:'Beverages',   pct:17, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Orders Today',   value:(Math.floor(Math.random()*80)+60)+'',    change:'+15%', up:true,  color:c.main, icon:'🍽️' },
        { label:'Revenue Today',  value:'₹'+(Math.floor(Math.random()*20)+10)+'k',change:'+20%',up:true,  color:c.sec,  icon:'💰' },
        { label:'Avg Order Value',value:'₹'+(Math.floor(Math.random()*200)+300)+'',change:'+8%',up:true,  color:c.ter,  icon:'🛒' },
        { label:'Customer Rating',value:(Math.random()*0.5+4.3).toFixed(1)+'/5', change:'+0.2', up:true,  color:c.q,    icon:'⭐' },
        { label:'Tables Occupied',value:(Math.floor(Math.random()*10)+10)+'/20', change:'+2',   up:true,  color:c.main, icon:'🪑' },
        { label:'Waste Reduced',  value:(Math.floor(Math.random()*10)+80)+'%',   change:'+5%',  up:true,  color:c.sec,  icon:'♻️' },
      ],
      activities: [
        { text:'Table #5 order: Butter Chicken + Naan',     time:'5 min ago',  color:c.main },
        { text:'20 orders delivered via Zomato 🛵',         time:'30 min ago', color:c.sec  },
        { text:'New menu item added: Truffle Pasta 🍝',     time:'1 hr ago',   color:c.ter  },
        { text:'Chef review: 5 stars from table #8 ⭐',     time:'2 hrs ago',  color:c.q    },
        { text:'Weekend special: 40% discount live!',       time:'This morning',color:'#a8a8b8'},
      ],
    },

    general: {
      barLabel: '📊 Monthly Overview',
      barXLabels: ['Jan','Feb','Mar','Apr','May','Jun'],
      barValues: [40,55,35,70,50,65],
      pieTitle: '📈 Category Breakdown',
      pieData: [
        { label:'Category A', pct:35, color:c.main },
        { label:'Category B', pct:25, color:c.sec  },
        { label:'Category C', pct:22, color:c.ter  },
        { label:'Others',     pct:18, color:'#a8a8b8' },
      ],
      metrics: [
        { label:'Total Count',    value:(Math.floor(Math.random()*900)+100)+'',   change:'+12%', up:true,  color:c.main, icon:'📊' },
        { label:'Growth Rate',    value:(Math.floor(Math.random()*20)+5)+'%',     change:'+3%',  up:true,  color:c.sec,  icon:'📈' },
        { label:'Active Items',   value:(Math.floor(Math.random()*90)+10)+'',     change:'-5%',  up:false, color:c.ter,  icon:'✅' },
        { label:'Score',          value:(Math.random()*1+4).toFixed(1)+'/5',      change:'+0.2', up:true,  color:c.q,    icon:'⭐' },
        { label:'New This Month', value:(Math.floor(Math.random()*200)+50)+'',    change:'+15%', up:true,  color:c.main, icon:'➕' },
        { label:'Avg Duration',   value:(Math.floor(Math.random()*10)+3)+'m',     change:'+1m',  up:true,  color:c.sec,  icon:'⏱️' },
      ],
      activities: [
        { text:'New record created successfully',           time:'2 min ago',  color:c.main },
        { text:name.split(' ')[0]+' updated settings',     time:'15 min ago', color:c.sec  },
        { text:'Report exported successfully',             time:'1 hr ago',   color:c.ter  },
        { text:'Monthly goal 85% achieved',                time:'3 hrs ago',  color:c.q    },
        { text:'Backup completed',                         time:'5 hrs ago',  color:'#a8a8b8' },
      ],
    },
  };

  return templates[topic] || templates.general;
}

/* ═══════════════════════════════════════════
   RENDER DASHBOARD
═══════════════════════════════════════════ */
function renderDashboard(data) {
  const { name, title, requirements, theme, metricCount } = data;
  const c = themeColors[theme] || themeColors.indigo;

  // 🧠 Detect topic from requirements text
  const topic = detectTopic(requirements);
  const content = getTopicContent(topic, requirements, name, c);

  const barXLabels = content.barXLabels;
  const barValues  = content.barValues;
  const maxBar     = Math.max(...barValues);
  const pieData    = content.pieData;

  const allMetrics = content.metrics;
  const metrics    = allMetrics.slice(0, metricCount);
  const gridCols   = Math.min(metricCount, 4);
  const activities = content.activities;

  // ── Metric cards HTML ──
  const metricsH = metrics.map(m => `
    <div class="metric-card" style="--m-color:${m.color}">
      <span class="metric-icon-emoji">${m.icon || '📊'}</span>
      <div class="metric-label">${m.label}</div>
      <div class="metric-value">${m.value}</div>
      <div style="display:flex;align-items:center;gap:6px;margin-top:8px;">
        <span class="metric-change ${m.up?'up':'down'}">${m.up?'▲':'▼'} ${m.change}</span>
        <span class="metric-change-period">vs last month</span>
      </div>
    </div>`).join('');

  // ── Bar chart HTML (with grid lines) ──
  const barsHTML = barValues.map((val,i) => {
    const pct = Math.round((val/maxBar)*100);
    // gradient shimmer via inline style
    return `<div class="bar-wrap">
      <div class="bar"
        style="height:${pct}%;background:linear-gradient(180deg,${c.main}ee,${c.main}99);"
        title="${barXLabels[i]}: ${val}">
      </div>
      <span class="bar-label">${barXLabels[i]}</span>
    </div>`;
  }).join('');

  const gridLinesH = `<div class="bar-chart-grid">
    <div class="bar-grid-line"></div>
    <div class="bar-grid-line"></div>
    <div class="bar-grid-line"></div>
    <div class="bar-grid-line"></div>
  </div>`;

  // ── Pie chart SVG ──
  const { svg: pieSVG, topLabel } = buildPieChart(pieData);
  const legendH = pieData.map(d => `
    <div class="pie-legend-item">
      <div class="pie-dot" style="background:${d.color};border-radius:3px;"></div>
      <span>${d.label}</span>
      <span class="pie-pct">${d.pct}%</span>
    </div>`).join('');

  // ── Activity feed HTML ──
  const activityH = activities.map(a => `
    <div class="activity-item">
      <div class="activity-dot-wrap" style="background:${a.color}18;">
        <span style="font-size:13px;">${a.icon || '⚡'}</span>
      </div>
      <div class="activity-text">${a.text}</div>
      <div class="activity-time">${a.time}</div>
    </div>`).join('');

  // ── Progress bars (topic-aware) ──
  const progressItems = pieData.map(d => `
    <div class="progress-item">
      <div class="progress-header">
        <span class="progress-label">${d.label}</span>
        <span class="progress-val">${d.pct}%</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${d.pct}%;background:${d.color};"></div>
      </div>
    </div>`).join('');

  // ── Topic badge ──
  const topicBadges = {
    travel:'✈️ Travel', finance:'💰 Finance', health:'❤️ Health',
    education:'📚 Education', sales:'💼 Sales', social:'📱 Social Media',
    hr:'👥 HR', food:'🍽️ Food', general:'📊 General'
  };
  const badge = topicBadges[topic] || '📊 General';

  // ── Inject activities with icons ──
  activities.forEach(a => {
    if (!a.icon) a.icon = ['⚡','🔔','📌','✅','🎯'][activities.indexOf(a) % 5];
  });

  document.getElementById('dashboard-output').innerHTML = `
    <div id="dash-content">

      <!-- HEADER -->
      <div class="dash-header">
        <div class="dash-header-left">
          <h1>${escapeHTML(title)}</h1>
          <div class="dash-by">
            <span>By ${escapeHTML(name)}</span>
            <span>·</span>
            <span>${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}, ${new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>
            <span class="topic-badge">${badge}</span>
          </div>
        </div>
      </div>

      <!-- REQUIREMENTS PILL -->
      <div class="dash-req-box">
        <strong>Your requirements:</strong> ${escapeHTML(requirements)}
      </div>

      <!-- METRIC CARDS -->
      <div class="metrics-grid" style="grid-template-columns:repeat(${gridCols},1fr);">
        ${metricsH}
      </div>

      <!-- CHARTS ROW -->
      <div class="charts-grid">
        <!-- Bar chart -->
        <div class="chart-card">
          <div class="chart-title-row">
            <span class="chart-title">${content.barLabel}</span>
            <span class="chart-badge">Last 6 periods</span>
          </div>
          <div class="bar-chart-wrap">
            ${gridLinesH}
            <div class="bar-chart">${barsHTML}</div>
          </div>
        </div>

        <!-- Donut chart -->
        <div class="chart-card">
          <div class="chart-title-row">
            <span class="chart-title">${content.pieTitle}</span>
            <span class="chart-badge">Distribution</span>
          </div>
          <div class="pie-container">
            <div class="pie-svg-wrap">
              ${pieSVG}
              <div class="pie-center-label">
                <div class="pie-center-pct">${topLabel}%</div>
                <div class="pie-center-sub">Top share</div>
              </div>
            </div>
            <div class="pie-legend">${legendH}</div>
          </div>
        </div>
      </div>

      <!-- BOTTOM ROW: Activity + Progress -->
      <div class="dash-bottom-row">
        <!-- Activity -->
        <div class="chart-card">
          <div class="chart-title-row">
            <span class="chart-title">⚡ Recent Activity</span>
            <span class="chart-badge">Live</span>
          </div>
          <div class="activity-list">${activityH}</div>
        </div>

        <!-- Progress -->
        <div class="chart-card">
          <div class="chart-title-row">
            <span class="chart-title">📊 Category Progress</span>
            <span class="chart-badge">This period</span>
          </div>
          <div class="progress-list">${progressItems}</div>
        </div>
      </div>

    </div>`;

  // Show action bar with topic chip
  const bar = document.getElementById('dash-action-bar');
  bar.classList.remove('hidden');
  document.getElementById('dab-title-label').textContent = 'Clean UI Dashboard — ' + title;
  const chipEl = document.getElementById('dab-topic-chip');
  if (chipEl) chipEl.textContent = badge;

  // Animate progress bars after render
  setTimeout(() => {
    document.querySelectorAll('.progress-fill').forEach(el => {
      const w = el.style.width;
      el.style.width = '0%';
      requestAnimationFrame(() => { el.style.width = w; });
    });
  }, 100);
}

function buildPieChart(data) {
  const cx=90, cy=90, r=72, inner=46;
  let start = -Math.PI/2, paths='';
  let topPct = 0, topColor = data[0].color;

  data.forEach(s => {
    const angle = (s.pct/100)*2*Math.PI, end = start+angle;
    const x1=cx+r*Math.cos(start), y1=cy+r*Math.sin(start);
    const x2=cx+r*Math.cos(end),   y2=cy+r*Math.sin(end);
    const ix1=cx+inner*Math.cos(start), iy1=cy+inner*Math.sin(start);
    const ix2=cx+inner*Math.cos(end),   iy2=cy+inner*Math.sin(end);
    const lg = angle>Math.PI?1:0;
    paths+=`<path d="M${ix1},${iy1} L${x1},${y1} A${r},${r} 0 ${lg},1 ${x2},${y2} L${ix2},${iy2} A${inner},${inner} 0 ${lg},0 ${ix1},${iy1} Z"
      fill="${s.color}" stroke="var(--bg-card)" stroke-width="3"/>`;
    if (s.pct > topPct) { topPct = s.pct; topColor = s.color; }
    start = end;
  });

  const svg = `<svg width="180" height="180" viewBox="0 0 180 180" style="display:block;">${paths}</svg>`;
  return { svg, topLabel: topPct };
}

/* ═══════════════════════════════════════════
   DOWNLOAD
═══════════════════════════════════════════ */
function downloadPNG() {
  const el = document.getElementById('dash-content');
  if (!el) { showToast('⚠️ Generate a dashboard first!'); return; }

  // Use html2canvas if available, else fallback
  if (window.html2canvas) {
    html2canvas(el, { scale:2, backgroundColor: isDark ? '#1a1a2e' : '#fff', useCORS:true }).then(canvas => {
      const link = document.createElement('a');
      link.download = (lastDashData?.title || 'dashboard') + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      stats.downloads++;
      updateStats();
      showToast('📷 PNG downloaded!');
    });
  } else {
    // Fallback: open dashboard in new tab for screenshot
    showToast('📷 Right-click the dashboard page to save as image!');
    window.print();
  }
}

function downloadPDF() {
  const el = document.getElementById('dash-content');
  if (!el) { showToast('⚠️ Generate a dashboard first!'); return; }
  // Use browser print dialog (best cross-browser PDF method)
  const title = lastDashData?.title || 'Dashboard';
  const printWin = window.open('','_blank');
  printWin.document.write(`
    <!DOCTYPE html><html><head>
    <title>${title}</title>
    <link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
      body { font-family:'Sora',sans-serif; background:#fff; color:#16153a; padding:2rem; }
      .metric-card { display:inline-block; width:22%; margin:0.5%; border:1px solid #e4e4ee; border-radius:10px; padding:1rem; vertical-align:top; }
      .metric-label { font-size:10px; font-weight:700; text-transform:uppercase; color:#a8a8b8; margin-bottom:6px; }
      .metric-value { font-size:24px; font-weight:800; }
      .metric-change.up { color:#059669; } .metric-change.down { color:#dc2626; }
      .chart-card, .dash-req-box { border:1px solid #e4e4ee; border-radius:10px; padding:1rem; margin:0.75rem 0; }
      .chart-title { font-weight:700; font-size:14px; margin-bottom:0.75rem; }
      .bar-chart { display:flex; align-items:flex-end; height:120px; gap:6px; }
      .bar-wrap { flex:1; display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; }
      .bar { width:100%; border-radius:4px 4px 0 0; }
      .bar-label { font-size:9px; color:#a8a8b8; margin-top:3px; }
      .metrics-grid { display:flex; flex-wrap:wrap; gap:0.5rem; margin:1rem 0; }
      .metrics-grid .metric-card { flex:1; min-width:120px; }
      h1 { font-size:24px; font-weight:800; } 
      .dash-by { font-size:12px; color:#a8a8b8; margin-top:4px; }
      @media print { body { padding:1rem; } }
    </style>
    </head><body>
    ${el.innerHTML}
    <script>window.onload=function(){window.print();window.close();}<\/script>
    </body></html>`);
  printWin.document.close();
  stats.downloads++;
  updateStats();
  showToast('📄 PDF dialog opened!');
}

function shareDashboard() {
  const url = window.location.href;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => showToast('🔗 Link copied to clipboard!'));
  } else {
    showToast('🔗 ' + url);
  }
}

/* ═══════════════════════════════════════════
   STATS & HISTORY
═══════════════════════════════════════════ */
function updateStats() {
  document.getElementById('stat-count').textContent     = stats.dashboards;
  document.getElementById('stat-req').textContent       = stats.requirements;
  document.getElementById('stat-charts').textContent    = stats.charts;
  document.getElementById('stat-downloads').textContent = stats.downloads;
}

function renderHistory() {
  const list    = document.getElementById('history-list');
  const clearBtn = document.getElementById('clear-history-btn');
  if (!dashHistory.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>No history yet.<br>Generate your first Clean UI Dashboard!</p></div>`;
    if (clearBtn) clearBtn.style.display='none';
    return;
  }
  if (clearBtn) clearBtn.style.display='block';
  list.innerHTML = dashHistory.map((item,i) => `
    <div class="history-card">
      <div class="history-info">
        <h3>${escapeHTML(item.title)}</h3>
        <p>By ${escapeHTML(item.name)} · ${item.time} · Theme: ${item.theme}</p>
      </div>
      <button class="history-view-btn" onclick="viewFromHistory(${i})">View →</button>
    </div>`).join('');
}

function viewFromHistory(index) {
  const item = dashHistory[index];
  lastDashData = item;
  renderDashboard(item);
  showPage('dashboard');
}

/* ═══════════════════════════════════════════
   KEYBOARD
═══════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const authVisible = !document.getElementById('auth-screen').classList.contains('hidden');
    if (authVisible) {
      const signinActive = document.getElementById('signin-form').classList.contains('active-form');
      if (signinActive) handleSignIn(); else handleSignUp();
    }
  }
  if (e.key === 'Escape') {
    closeGoogleModal();
    closeSettings();
  }
});

/* ═══════════════════════════════════════════
   INIT
═══════════════════════════════════════════ */
updateStats();