/* ═══════════════════════════════════════════════
   app.js — Boot, auth, navigation, modals
   ═══════════════════════════════════════════════ */
'use strict';

var App = (function () {
  var _attempts   = 0;
  var _lockUntil  = 0;
  var _currentPage = null;

  var ADMIN_PAGES = ['adminDash', 'deals', 'agents', 'comms', 'design', 'report', 'adminProfile'];
  var AGENT_PAGES = ['agentDash', 'myDeals', 'myComm', 'deRev'];
  var SHARED      = ['wa'];

  /* ── Boot ── */
  function boot() {
    if (API.restoreSession()) {
      _startApp();
    } else {
      _showLogin();
    }

    document.getElementById('login-btn').addEventListener('click', _doLogin);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var ls = document.getElementById('login-screen');
      if (ls && ls.style.display !== 'none' && !ls.classList.contains('hide')) _doLogin();
    });
    document.querySelectorAll('.modal-backdrop').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) closeModal(m.id); });
    });
  }

  /* ── Login screen ── */
  function _showLogin(msg) {
    document.getElementById('app').style.display = 'none';
    document.getElementById('app').classList.remove('visible');
    var ls = document.getElementById('login-screen');
    ls.style.display = 'flex';
    ls.classList.remove('hide');
    if (msg) {
      var err = document.getElementById('login-error');
      if (err) { err.textContent = msg; err.style.display = 'block'; }
    }
    var em = document.getElementById('login-email'); if (em) em.value = '';
    var pw = document.getElementById('login-pass');  if (pw) pw.value = '';
  }

  function showLogin(msg) { _showLogin(msg); }

  /* ── Login action ── */
  function _doLogin() {
    var email = (document.getElementById('login-email') || {}).value || '';
    var pass  = (document.getElementById('login-pass')  || {}).value || '';
    var errEl = document.getElementById('login-error');
    var lckEl = document.getElementById('login-lockout');
    var timEl = document.getElementById('lockout-timer');
    var btn   = document.getElementById('login-btn');

    if (errEl) errEl.style.display = 'none';
    if (lckEl) lckEl.style.display = 'none';

    if (Date.now() < _lockUntil) {
      _countdown(Math.ceil((_lockUntil - Date.now()) / 1000), lckEl, timEl);
      return;
    }
    if (!email.trim() || !pass.trim()) {
      if (errEl) { errEl.textContent = 'Please enter your email and password.'; errEl.style.display = 'block'; }
      return;
    }

    btn.disabled    = true;
    btn.textContent = 'Signing in…';

    API.auth.login(email.trim(), pass.trim())
      .then(function () {
        btn.disabled = false; btn.textContent = 'Sign In →';
        _attempts = 0;
        var ls = document.getElementById('login-screen');
        ls.classList.add('hide');
        setTimeout(function () { ls.style.display = 'none'; _startApp(); }, 300);
      })
      .catch(function (err) {
        btn.disabled = false; btn.textContent = 'Sign In →';
        _attempts++;
        if (_attempts >= 5) {
          _lockUntil = Date.now() + 30000;
          _attempts  = 0;
          _countdown(30, lckEl, timEl);
          return;
        }
        var left = 5 - _attempts;
        if (errEl) {
          errEl.textContent = (err.message || 'Incorrect email or password') +
            ' (' + left + ' attempt' + (left === 1 ? '' : 's') + ' left)';
          errEl.style.display = 'block';
        }
        var box = document.querySelector('.login-box');
        if (box) { box.style.animation = 'none'; setTimeout(function () { box.style.animation = 'shake .4s ease'; }, 10); }
      });
  }

  function _countdown(secs, lckEl, timEl, errEl) {
    if (errEl) errEl.style.display = 'none';
    if (!lckEl) return;
    lckEl.style.display = 'block';
    var r = secs;
    if (timEl) timEl.textContent = r;
    var iv = setInterval(function () {
      r--;
      if (timEl) timEl.textContent = r;
      if (r <= 0) { clearInterval(iv); lckEl.style.display = 'none'; }
    }, 1000);
  }

  /* ── Logout ── */
  function doLogout() { API.clearSession(); _showLogin(); }

  /* ── Start app ── */
  function _startApp() {
    var user = API.getUser();
    if (!user) { _showLogin(); return; }

    var app = document.getElementById('app');
    app.style.display = 'flex';
    app.classList.add('visible');

    _updateSidebar(user);
    document.getElementById('nav-admin').style.display = API.isAdmin() ? 'block' : 'none';
    document.getElementById('nav-agent').style.display = API.isAgent() ? 'block' : 'none';

    document.querySelectorAll('.nav-item[data-page]').forEach(function (el) {
      el.addEventListener('click', function () { go(el.getAttribute('data-page')); });
    });

    go(API.isAdmin() ? 'adminDash' : 'agentDash');
  }

  function _updateSidebar(user) {
    var el;
    el = document.getElementById('sb-name'); if (el) el.textContent = user.name;
    el = document.getElementById('sb-role'); if (el) el.textContent = user.role === 'admin' ? 'Administrator' : 'Sales Agent';
    el = document.getElementById('sb-av');   if (el) { el.textContent = user.initials; el.style.background = user.color; el.style.color = '#fff'; }
  }

  function updateSidebar(u) { _updateSidebar(u); }

  /* ── Navigate ── */
  function go(pageId) {
    var allowed = SHARED.slice();
    if (API.isAdmin()) allowed = ADMIN_PAGES.concat(SHARED);
    if (API.isAgent()) allowed = AGENT_PAGES.concat(SHARED);

    if (allowed.indexOf(pageId) === -1) {
      UI.toast('Access denied', 'error');
      go(API.isAdmin() ? 'adminDash' : 'agentDash');
      return;
    }

    _currentPage = pageId;
    document.querySelectorAll('.page').forEach(function (p) { p.classList.remove('active'); });
    var pg = document.getElementById('page-' + pageId);
    if (pg) pg.classList.add('active');
    document.querySelectorAll('.nav-item').forEach(function (n) {
      n.classList.toggle('active', n.getAttribute('data-page') === pageId);
    });

    var map = {
      adminDash:    Pages.adminDash,
      deals:        Pages.deals,
      agents:       Pages.agents,
      comms:        Pages.commissions,
      design:       Pages.designHub,
      report:       Pages.reports,
      adminProfile: Pages.adminProfile,
      agentDash:    Pages.agentDash,
      myDeals:      Pages.myDeals,
      myComm:       Pages.myCommission,
      deRev:        Pages.designReview,
      wa:           Pages.whatsapp
    };
    if (map[pageId]) map[pageId]();
  }

  function currentPage() { return _currentPage; }

  /* ── Modals ── */
  function openModal(id)  { var el = document.getElementById(id); if (el) el.classList.add('open'); }
  function closeModal(id) { var el = document.getElementById(id); if (el) el.classList.remove('open'); }

  return {
    boot:         boot,
    showLogin:    showLogin,
    doLogout:     doLogout,
    updateSidebar:updateSidebar,
    go:           go,
    currentPage:  currentPage,
    openModal:    openModal,
    closeModal:   closeModal
  };
})();
