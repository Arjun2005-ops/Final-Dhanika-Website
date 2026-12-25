/**
 * Fiona Florist by Dhanika — Auth System
 * Register & Login using Mobile Number + Password
 * Data stored securely in localStorage (client-side)
 */

'use strict';

// ============================================================
// STORAGE KEYS
// ============================================================
const AUTH_USERS_KEY   = 'fiona_auth_users_v1';
const AUTH_SESSION_KEY = 'fiona_auth_session_v1';

// ============================================================
// STORAGE HELPERS
// ============================================================
function getAllUsers() {
  try { return JSON.parse(localStorage.getItem(AUTH_USERS_KEY)) || {}; }
  catch { return {}; }
}

function saveAllUsers(users) {
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
}

function getSession() {
  try { return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY)); }
  catch { return null; }
}

function saveSession(mobile) {
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ mobile, loggedAt: Date.now() }));
}

function clearSession() {
  localStorage.removeItem(AUTH_SESSION_KEY);
}

function isLoggedIn() {
  return !!getSession();
}

function getCurrentUser() {
  const session = getSession();
  if (!session) return null;
  const users = getAllUsers();
  return users[session.mobile] || null;
}

// ============================================================
// SIMPLE PASSWORD HASH (SHA-256 via Web Crypto)
// ============================================================
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data    = encoder.encode(password + 'fiona_florist_salt_2024');
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// ============================================================
// MODAL STATE
// ============================================================
let authMode = 'login'; // 'login' | 'register'

// ============================================================
// MODAL OPEN / CLOSE
// ============================================================
function openAuthModal(mode = 'login') {
  authMode = mode;
  const modal = document.getElementById('auth-modal');
  if (!modal) return;

  clearAuthErrors();
  clearAuthFields();
  showAuthView(mode);

  modal.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Focus first input after animation
  setTimeout(() => {
    const firstInput = modal.querySelector('.auth-view.active input');
    if (firstInput) firstInput.focus();
  }, 150);
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (!modal) return;
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

function clearAuthErrors() {
  document.querySelectorAll('.auth-error').forEach(el => el.textContent = '');
}

function clearAuthFields() {
  document.querySelectorAll('#auth-modal input').forEach(el => el.value = '');
}

function showAuthView(mode) {
  document.querySelectorAll('.auth-view').forEach(el => el.classList.remove('active'));
  const view = document.getElementById(`auth-view-${mode}`);
  if (view) view.classList.add('active');

  document.getElementById('tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('tab-register').classList.toggle('active', mode === 'register');
}

// ============================================================
// VALIDATION HELPERS
// ============================================================
function setError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

function validateMobile(mobile) {
  return /^[6-9]\d{9}$/.test(mobile);
}

function validatePassword(password) {
  return password.length >= 6;
}

// ============================================================
// ADMIN AUTH VERIFICATION (SHA-256 HASH VERIFICATION)
// Stored as secure one-way cryptographic hashes.
// ============================================================
const ADMIN_ID_HASHES = [
  "a8f93958a5dcee340ce59b465df4087d94e30b033a21f31d28c08c8296513f99", // Admin Number Hash
  "71948b926f0b62d460c82a515c1ccd547f46152f45363c82262da39d89e758e9"  // Admin ID Hash
];
const ADMIN_PWD_HASH = "f08a723d52b6dc68c1aabd9a973065cc2de0f5bd8ec467ceb254368b330c46a5"; // Admin Password Hash

async function verifyAdminAuth(identifier, password) {
  const cleanId = String(identifier || "").trim().toLowerCase();
  const cleanPwd = String(password || "");
  if (!cleanId || !cleanPwd) return false;

  const enc = new TextEncoder();
  const [idBuf, pwdBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(cleanId)),
    crypto.subtle.digest("SHA-256", enc.encode(cleanPwd))
  ]);

  const idHash = Array.from(new Uint8Array(idBuf)).map(b => b.toString(16).padStart(2, "0")).join("");
  const pwdHash = Array.from(new Uint8Array(pwdBuf)).map(b => b.toString(16).padStart(2, "0")).join("");

  return ADMIN_ID_HASHES.includes(idHash) && pwdHash === ADMIN_PWD_HASH;
}

// ============================================================
// LOGIN
// ============================================================
async function handleLogin() {
  clearAuthErrors();

  const idInput    = document.getElementById('login-mobile').value.trim();
  const password   = document.getElementById('login-password').value;

  if (!idInput) {
    setError('login-mobile-error', 'Please enter your mobile number or ID.');
    return;
  }
  if (!password) {
    setError('login-password-error', 'Please enter your password.');
    return;
  }

  // 1. Check Admin Credentials first
  const isAdmin = await verifyAdminAuth(idInput, password);
  if (isAdmin) {
    setLoginLoading(true);
    await new Promise(r => setTimeout(r, 350));
    const adminMobile = idInput.replace(/\D/g, '') || "store_admin";
    localStorage.setItem('fiona_admin_active', 'true');
    saveSession(adminMobile);

    const users = getAllUsers();
    users[adminMobile] = {
      mobile: adminMobile,
      name: "Dhanika",
      city: "Maharashtra",
      address: "Fiona Florist Studio",
      isAdmin: true,
      createdAt: users[adminMobile]?.createdAt || new Date().toISOString()
    };
    saveAllUsers(users);

    closeAuthModal();
    updateAuthNavUI();
    setLoginLoading(false);
    if (typeof updateCartBadges === 'function') updateCartBadges();
    if (typeof showToast === 'function') {
      showToast("Welcome back, Admin Dhanika! 👑 Access the Admin Dashboard from your profile.", "success");
    }
    return;
  }

  // 2. Regular User Login
  const mobileRaw = idInput.replace(/\D/g, '');
  if (!validateMobile(mobileRaw)) {
    setError('login-mobile-error', 'Enter a valid 10-digit Indian mobile number.');
    return;
  }

  const users = getAllUsers();
  const user  = users[mobileRaw];

  if (!user) {
    setError('login-mobile-error', 'No account found with this mobile number. Please register.');
    return;
  }

  const hashed = await hashPassword(password);
  if (hashed !== user.passwordHash) {
    setError('login-password-error', 'Incorrect password. Please try again.');
    return;
  }

  // Show loading
  setLoginLoading(true);
  await new Promise(r => setTimeout(r, 400)); // brief UX delay

  saveSession(mobileRaw);
  closeAuthModal();
  updateAuthNavUI();
  setLoginLoading(false);

  // Refresh cart badge to show this user's items
  if (typeof updateCartBadges === 'function') updateCartBadges();

  if (typeof showToast === 'function') {
    showToast(`Welcome back, ${user.name}! 🌸`);
  }
}

function setLoginLoading(on) {
  const btn = document.getElementById('login-submit-btn');
  if (!btn) return;
  btn.disabled   = on;
  btn.textContent = on ? 'Logging in…' : 'Login →';
}

// ============================================================
// REGISTER
// ============================================================
async function handleRegister() {
  clearAuthErrors();

  const name       = document.getElementById('reg-name').value.trim();
  const mobileRaw  = document.getElementById('reg-mobile').value.replace(/\D/g, '').trim();
  const city       = document.getElementById('reg-city').value.trim();
  const address    = document.getElementById('reg-address').value.trim();
  const password   = document.getElementById('reg-password').value;
  const confirmPwd = document.getElementById('reg-confirm-password').value;

  let valid = true;

  if (name.length < 2) {
    setError('reg-name-error', 'Please enter your full name (at least 2 characters).');
    valid = false;
  }
  if (!validateMobile(mobileRaw)) {
    setError('reg-mobile-error', 'Enter a valid 10-digit Indian mobile number (starts with 6-9).');
    valid = false;
  }
  if (city.length < 2) {
    setError('reg-city-error', 'Please enter your city.');
    valid = false;
  }
  if (address.length < 5) {
    setError('reg-address-error', 'Please enter your delivery address (at least 5 characters).');
    valid = false;
  }
  if (!validatePassword(password)) {
    setError('reg-password-error', 'Password must be at least 6 characters.');
    valid = false;
  }
  if (password !== confirmPwd) {
    setError('reg-confirm-password-error', 'Passwords do not match.');
    valid = false;
  }
  if (!valid) return;

  const users = getAllUsers();
  if (users[mobileRaw]) {
    setError('reg-mobile-error', 'This mobile number is already registered. Please log in.');
    return;
  }

  // Show loading
  setRegisterLoading(true);

  const hashed = await hashPassword(password);

  users[mobileRaw] = {
    mobile:       mobileRaw,
    name:         name,
    city:         city,
    address:      address,
    passwordHash: hashed,
    createdAt:    new Date().toISOString()
  };

  saveAllUsers(users);
  await new Promise(r => setTimeout(r, 400));

  saveSession(mobileRaw);
  closeAuthModal();
  updateAuthNavUI();
  setRegisterLoading(false);

  // Refresh cart badge (new user starts with an empty cart)
  if (typeof updateCartBadges === 'function') updateCartBadges();

  if (typeof showToast === 'function') {
    showToast(`Account created! Welcome, ${name}! 🌸`);
  }
}

function setRegisterLoading(on) {
  const btn = document.getElementById('register-submit-btn');
  if (!btn) return;
  btn.disabled    = on;
  btn.textContent = on ? 'Creating Account…' : 'Create Account 🌸';
}

// ============================================================
// LOGOUT
// ============================================================
function logout() {
  localStorage.removeItem('fiona_admin_active');
  clearSession();
  updateAuthNavUI();
  closeUserDropdown();

  // Reset cart badge to 0 — logged out users have no cart
  if (typeof updateCartBadges === 'function') updateCartBadges();

  // If on the cart page, redirect to home (they can't see their cart logged out)
  if (window.location.pathname.includes('cart.html')) {
    if (typeof showToast === 'function') showToast('Logged out. Please login to view your bag. 🌷');
    setTimeout(() => { window.location.href = 'index.html'; }, 1500);
  } else {
    if (typeof showToast === 'function') showToast('Logged out successfully. See you soon! 🌷');
  }
}

// ============================================================
// TOGGLE PASSWORD VISIBILITY
// ============================================================
function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    btnEl.innerHTML = eyeOffIcon();
    btnEl.setAttribute('aria-label', 'Hide password');
  } else {
    input.type = 'password';
    btnEl.innerHTML = eyeIcon();
    btnEl.setAttribute('aria-label', 'Show password');
  }
}

function eyeIcon() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
}

function eyeOffIcon() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
}

// ============================================================
// USER DROPDOWN
// ============================================================
function toggleUserDropdown() {
  const dd = document.getElementById('user-dropdown');
  if (!dd) return;
  const isOpen = dd.classList.contains('open');
  closeUserDropdown();
  if (!isOpen) {
    const user   = getCurrentUser();
    const isAdmin = localStorage.getItem('fiona_admin_active') === 'true' || Boolean(user && user.isAdmin);
    const nameEl = document.getElementById('dropdown-user-name');
    const mobEl  = document.getElementById('dropdown-user-mobile');
    const cityEl = document.getElementById('dropdown-user-city');
    if (nameEl && user) nameEl.textContent = user.name + (isAdmin ? " (Admin 👑)" : "");
    if (mobEl  && user) mobEl.textContent  = '+91 ' + user.mobile.replace(/(\d{5})(\d{5})/, '$1 $2');
    if (cityEl && user) cityEl.textContent = user.city || '';

    // Manage Admin Dashboard button in dropdown
    let adminBtn = dd.querySelector('.dropdown-admin-link');
    if (isAdmin) {
      if (!adminBtn) {
        adminBtn = document.createElement('a');
        adminBtn.className = 'user-dropdown-item dropdown-admin-link';
        adminBtn.href = 'admin.html';
        adminBtn.style.cssText = 'color:var(--color-burgundy); font-weight:700; background:var(--color-blush-pink-light); border-radius:var(--radius-sm); margin:6px 8px; text-decoration:none; display:flex; align-items:center; gap:0.5rem;';
        adminBtn.innerHTML = `⚙️ Admin Dashboard &rarr;`;
        const divider = dd.querySelector('.user-dropdown-divider');
        dd.insertBefore(adminBtn, divider);
      }
      adminBtn.style.display = 'flex';
    } else if (adminBtn) {
      adminBtn.style.display = 'none';
    }

    dd.classList.add('open');
  }
}

function closeUserDropdown() {
  document.querySelectorAll('#user-dropdown').forEach(dd => dd.classList.remove('open'));
}

// ============================================================
// UPDATE NAV UI BASED ON AUTH STATE
// ============================================================
function updateAuthNavUI() {
  const loggedIn = isLoggedIn();
  const user     = getCurrentUser();
  const isAdmin  = localStorage.getItem('fiona_admin_active') === 'true' || Boolean(user && user.isAdmin);

  // Guest button
  document.querySelectorAll('.auth-btn-guest').forEach(el => {
    el.style.display = loggedIn ? 'none' : '';
  });

  // User avatar wrapper
  document.querySelectorAll('.auth-user-wrap').forEach(wrap => {
    wrap.style.display = loggedIn ? '' : 'none';
  });

  // Avatar initials
  document.querySelectorAll('.auth-btn-user').forEach(el => {
    if (loggedIn && user) {
      const avatar = el.querySelector('.user-avatar-initials');
      if (avatar) {
        avatar.textContent = isAdmin ? "👑" : user.name.charAt(0).toUpperCase();
        if (isAdmin) {
          avatar.style.background = "linear-gradient(135deg, #d4af37, #8f173c)";
          avatar.title = "Store Admin";
        } else {
          avatar.style.background = "";
          avatar.title = "My Account";
        }
      }
    }
  });

  // Mobile nav auth section
  const mobileAuthLink = document.getElementById('mobile-nav-auth-link');
  if (mobileAuthLink) {
    if (loggedIn && user) {
      mobileAuthLink.innerHTML = `
        <span class="mobile-user-info">Hi, ${user.name.split(' ')[0]} ${isAdmin ? '👑' : '👋'}</span>
        ${isAdmin ? '<div style="margin-top:0.4rem;"><a href="admin.html" style="color:var(--color-burgundy); font-weight:700;">⚙️ Admin Dashboard &rarr;</a></div>' : ''}
      `;
    } else {
      mobileAuthLink.innerHTML = `<a href="#" onclick="openAuthModal('login');return false;">Login / Register</a>`;
    }
  }
}

// ============================================================
// DOM READY
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  injectAuthModal();
  injectNavAuthButton();
  updateAuthNavUI();
  setupAuthEventListeners();
});

// ============================================================
// INJECT AUTH MODAL HTML
// ============================================================
function injectAuthModal() {
  if (document.getElementById('auth-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'auth-modal';
  modal.className = 'auth-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'auth-modal-title');

  modal.innerHTML = `
    <div class="auth-modal-backdrop" id="auth-modal-backdrop"></div>
    <div class="auth-modal-box">

      <!-- Header -->
      <div class="auth-modal-header">
        <div class="auth-logo-mini">
          <img src="assets/Logo/logo.jpeg" alt="Fiona Florist" onerror="this.style.display='none'">
          <span>Fiona Florist</span>
        </div>
        <button class="auth-close-btn" id="auth-close-btn" aria-label="Close login form">&times;</button>
      </div>

      <!-- Tabs -->
      <div class="auth-tabs" role="tablist">
        <button class="auth-tab active" id="tab-login"    role="tab" aria-selected="true"  onclick="showAuthView('login');authMode='login';">Login</button>
        <button class="auth-tab"        id="tab-register" role="tab" aria-selected="false" onclick="showAuthView('register');authMode='register';">Register</button>
      </div>

      <!-- ======== LOGIN VIEW ======== -->
      <div class="auth-view active" id="auth-view-login">
        <h2 class="auth-modal-title">Welcome Back 🌷</h2>
        <p class="auth-modal-subtitle">Login with your mobile number &amp; password</p>

        <!-- Mobile -->
        <div class="auth-field">
          <label class="auth-label" for="login-mobile">Mobile Number / Admin ID</label>
          <div class="auth-phone-input-wrap">
            <span class="auth-phone-prefix">🇮🇳 +91</span>
            <input type="text" id="login-mobile" class="auth-input"
              placeholder="Mobile number or admin ID" maxlength="30" autocomplete="username">
          </div>
          <span class="auth-error" id="login-mobile-error"></span>
        </div>

        <!-- Password -->
        <div class="auth-field">
          <label class="auth-label" for="login-password">Password</label>
          <div class="auth-password-wrap">
            <input type="password" id="login-password" class="auth-input"
              placeholder="Enter your password" maxlength="64" autocomplete="current-password">
            <button type="button" class="auth-eye-btn" aria-label="Show password"
              onclick="togglePasswordVisibility('login-password', this)">
              ${eyeIcon()}
            </button>
          </div>
          <span class="auth-error" id="login-password-error"></span>
        </div>

        <button class="auth-submit-btn" id="login-submit-btn" onclick="handleLogin()">
          Login &rarr;
        </button>

        <p class="auth-switch-text">
          Don't have an account?
          <button class="auth-link-btn" onclick="showAuthView('register');authMode='register';">Create one here</button>
        </p>
      </div>

      <!-- ======== REGISTER VIEW ======== -->
      <div class="auth-view" id="auth-view-register">
        <h2 class="auth-modal-title">Create Account 🌸</h2>
        <p class="auth-modal-subtitle">Join Fiona Florist — it only takes a minute</p>

        <!-- Name -->
        <div class="auth-field">
          <label class="auth-label" for="reg-name">Full Name <span class="auth-required">*</span></label>
          <input type="text" id="reg-name" class="auth-input"
            placeholder="e.g. Priya Sharma" maxlength="60" autocomplete="name">
          <span class="auth-error" id="reg-name-error"></span>
        </div>

        <!-- Mobile -->
        <div class="auth-field">
          <label class="auth-label" for="reg-mobile">Mobile Number <span class="auth-required">*</span></label>
          <div class="auth-phone-input-wrap">
            <span class="auth-phone-prefix">🇮🇳 +91</span>
            <input type="tel" id="reg-mobile" class="auth-input"
              placeholder="98765 43210" maxlength="10" inputmode="numeric" autocomplete="tel">
          </div>
          <span class="auth-error" id="reg-mobile-error"></span>
        </div>

        <!-- City -->
        <div class="auth-field">
          <label class="auth-label" for="reg-city">City <span class="auth-required">*</span></label>
          <input type="text" id="reg-city" class="auth-input"
            placeholder="e.g. Pune, Mumbai, Nashik" maxlength="50" autocomplete="address-level2">
          <span class="auth-error" id="reg-city-error"></span>
        </div>

        <!-- Address -->
        <div class="auth-field">
          <label class="auth-label" for="reg-address">Delivery Address <span class="auth-required">*</span></label>
          <textarea id="reg-address" class="auth-input auth-textarea"
            placeholder="House/Flat No., Street, Area, PIN code…"
            rows="2" maxlength="200" autocomplete="street-address"></textarea>
          <span class="auth-error" id="reg-address-error"></span>
        </div>

        <!-- Password row -->
        <div class="auth-field-row">
          <div class="auth-field">
            <label class="auth-label" for="reg-password">Password <span class="auth-required">*</span></label>
            <div class="auth-password-wrap">
              <input type="password" id="reg-password" class="auth-input"
                placeholder="Min. 6 characters" maxlength="64" autocomplete="new-password">
              <button type="button" class="auth-eye-btn" aria-label="Show password"
                onclick="togglePasswordVisibility('reg-password', this)">
                ${eyeIcon()}
              </button>
            </div>
            <span class="auth-error" id="reg-password-error"></span>
          </div>

          <div class="auth-field">
            <label class="auth-label" for="reg-confirm-password">Confirm Password <span class="auth-required">*</span></label>
            <div class="auth-password-wrap">
              <input type="password" id="reg-confirm-password" class="auth-input"
                placeholder="Repeat password" maxlength="64" autocomplete="new-password">
              <button type="button" class="auth-eye-btn" aria-label="Show password"
                onclick="togglePasswordVisibility('reg-confirm-password', this)">
                ${eyeIcon()}
              </button>
            </div>
            <span class="auth-error" id="reg-confirm-password-error"></span>
          </div>
        </div>

        <button class="auth-submit-btn" id="register-submit-btn" onclick="handleRegister()">
          Create Account 🌸
        </button>

        <p class="auth-switch-text">
          Already have an account?
          <button class="auth-link-btn" onclick="showAuthView('login');authMode='login';">Login here</button>
        </p>
      </div>

      <p class="auth-privacy">
        🔒 Your information is stored safely on your device only.
      </p>
    </div>
  `;

  document.body.appendChild(modal);
}

// ============================================================
// INJECT USER ICON INTO NAVBAR
// ============================================================
function injectNavAuthButton() {
  const navActions = document.querySelector('.nav-actions');
  if (!navActions || navActions.querySelector('.auth-nav-wrap')) return;

  const hamburger = navActions.querySelector('.hamburger-btn');

  const wrap = document.createElement('div');
  wrap.className = 'auth-nav-wrap';
  wrap.innerHTML = `
    <!-- Guest icon -->
    <button class="icon-btn auth-btn-guest" aria-label="Login or Register"
      title="Login / Register" onclick="openAuthModal('login')">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    </button>

    <!-- Logged-in user avatar -->
    <div class="auth-user-wrap" style="display:none; position:relative;">
      <button class="icon-btn auth-btn-user" aria-label="My Account"
        title="My Account" onclick="toggleUserDropdown()">
        <span class="user-avatar-initials">U</span>
      </button>

      <div class="user-dropdown" id="user-dropdown">
        <div class="user-dropdown-info">
          <div class="user-dropdown-name"   id="dropdown-user-name">User</div>
          <div class="user-dropdown-mobile" id="dropdown-user-mobile">+91 XXXXX XXXXX</div>
          <div class="user-dropdown-city"   id="dropdown-user-city"></div>
        </div>
        <hr class="user-dropdown-divider">
        <button class="user-dropdown-item" onclick="logout()">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          Logout
        </button>
      </div>
    </div>
  `;

  navActions.insertBefore(wrap, hamburger);

  // Mobile nav link
  const mobileNavLinks = document.querySelector('.mobile-nav-links');
  if (mobileNavLinks && !document.getElementById('mobile-nav-auth-link')) {
    const li = document.createElement('li');
    li.id = 'mobile-nav-auth-link';
    li.innerHTML = `<a href="#" onclick="openAuthModal('login');return false;">Login / Register</a>`;
    mobileNavLinks.appendChild(li);
  }
}

// ============================================================
// GLOBAL EVENT LISTENERS
// ============================================================
function setupAuthEventListeners() {
  document.addEventListener('click', e => {
    // Close modal on backdrop
    if (e.target.id === 'auth-modal-backdrop' || e.target.id === 'auth-close-btn') {
      closeAuthModal();
    }
    // Close dropdown when clicking outside
    if (!e.target.closest('.auth-user-wrap')) {
      closeUserDropdown();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeAuthModal();
      closeUserDropdown();
    }
    if (e.key === 'Enter') {
      const id = document.activeElement?.id;
      if (['login-mobile', 'login-password'].includes(id))        handleLogin();
      if (['reg-name','reg-mobile','reg-city','reg-password','reg-confirm-password'].includes(id)) handleRegister();
    }
  });

  // Digits-only for register phone field
  document.addEventListener('input', e => {
    if (e.target.id === 'reg-mobile') {
      e.target.value = e.target.value.replace(/\D/g, '');
    }
  });
}

// ============================================================
// INLINE eye icon for initial render (before DOM ready)
// ============================================================
function eyeIcon() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
}
