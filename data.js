/* ═══════════════════════════════════════════════
   data.js — Local data layer (no server needed)
   Uses localStorage so data persists between sessions.
   Exposes the same API interface as the server version.
   ═══════════════════════════════════════════════ */
'use strict';

/* ── Business Rules ─────────────────────────── */
var RULES = {
  pricePerBook:     250,
  printCostPerBook: 80,
  minDeals:         10,
  downpaymentRate:  0.50,
  rates:   { small: 0.08, medium: 0.10, large: 0.15 },
  bonuses: [{ min: 15, bonus: 1000 }, { min: 12, bonus: 500 }],
  mixRule: { minSmall: 3, minMedium: 3, penalty: 0.02 }
};

function _getRate(books) {
  if (books >= 30) return RULES.rates.large;
  if (books >= 20) return RULES.rates.medium;
  return RULES.rates.small;
}

function _calcDeal(books) {
  var total      = books * RULES.pricePerBook;
  var rate       = _getRate(books);
  var commission = Math.round(total * rate);
  var down       = Math.round(total * RULES.downpaymentRate);
  return {
    total:      total,
    rate:       rate,
    rateLabel:  Math.round(rate * 100) + '%',
    commission: commission,
    down:       down
  };
}

function _monthlyPayout(agentId) {
  var delivered = _store.deals().filter(function (d) {
    return d.agentId === agentId && d.status === 'Delivered';
  });
  var tot = delivered.length;
  var sm  = delivered.filter(function (d) { return d.books <= 10; }).length;
  var md  = delivered.filter(function (d) { return d.books === 20; }).length;

  if (tot < RULES.minDeals) {
    return { qualified: false, total: tot, small: sm, medium: md,
             base: 0, penalty: 0, bonus: 0, final: 0, nextBonusAt: RULES.minDeals };
  }

  var base      = delivered.reduce(function (s, d) { return s + d.commission; }, 0);
  var mixOk     = sm >= RULES.mixRule.minSmall && md >= RULES.mixRule.minMedium;
  var penalty   = mixOk ? 0 : Math.round(base * RULES.mixRule.penalty);
  var bonusTier = RULES.bonuses.find(function (b) { return tot >= b.min; });
  var bonus     = bonusTier ? bonusTier.bonus : 0;
  var nextB     = RULES.bonuses.find(function (b) { return tot < b.min; });

  return {
    qualified: true, total: tot, small: sm, medium: md,
    base: base, penalty: penalty, bonus: bonus,
    final: base - penalty + bonus, mixOk: mixOk,
    nextBonusAt: nextB ? nextB.min : null
  };
}

/* ── localStorage store ─────────────────────── */
var _store = {
  _r: function (k)    { try { return JSON.parse(localStorage.getItem('kb_' + k) || '[]'); } catch (e) { return []; } },
  _w: function (k, v) { localStorage.setItem('kb_' + k, JSON.stringify(v)); },
  users:     function () { return this._r('users'); },
  deals:     function () { return this._r('deals'); },
  saveUsers: function (d) { this._w('users', d); },
  saveDeals: function (d) { this._w('deals', d); },
  nextId:    function () {
    var ids = this.deals().map(function (d) { return parseInt(d.id.replace('D', '')) || 0; });
    return 'D' + String((ids.length ? Math.max.apply(null, ids) : 0) + 1).padStart(3, '0');
  }
};

/* ── Seed admin on first run ────────────────── */
(function () {
  if (!_store.users().length) {
    _store.saveUsers([{
      id: 'u1', name: 'Admin', email: 'admin@kidsbook.com',
      passHash: 'b64$QWRtaW5AS2lkc0Jvb2syMDI1',
      role: 'admin', initials: 'AD', color: '#e8593c',
      status: 'active', channel: 'All', phone: '', createdAt: '2026-01-01'
    }]);
  }
})();

/* ── Helpers ────────────────────────────────── */
function _hash(pw)        { return 'b64$' + btoa(unescape(encodeURIComponent(pw))); }
function _verify(pw, h)   { try { return btoa(unescape(encodeURIComponent(pw))) === h.slice(4); } catch(e) { return false; } }
function _safe(u)         { var o = Object.assign({}, u); delete o.passHash; return o; }
function _ok(v)           { return Promise.resolve(v); }
function _err(msg)        { return Promise.reject(new Error(msg)); }

function _buildPerf(agentId) {
  var u = _store.users().find(function (u) { return u.id === agentId; });
  var p = _monthlyPayout(agentId);
  return Object.assign({ agentId: agentId, name: u ? u.name : '', initials: u ? u.initials : '', color: u ? u.color : '' }, p);
}

function _adminDash() {
  var all       = _store.deals();
  var agents    = _store.users().filter(function (u) { return u.role === 'sales' && u.status === 'active'; });
  var delivered = all.filter(function (d) { return d.status === 'Delivered'; });
  return {
    totalRevenue:    all.reduce(function (s, d) { return s + d.total; }, 0),
    totalDeals:      all.length,
    netProfit:       delivered.reduce(function (s, d) { return s + d.total; }, 0)
                     - delivered.reduce(function (s, d) { return s + d.books * 80; }, 0)
                     - delivered.filter(function (d) { return d.commStatus === 'paid'; }).reduce(function (s, d) { return s + d.commission; }, 0),
    activeAgents:    agents.length,
    qualifiedAgents: agents.filter(function (a) { return _monthlyPayout(a.id).qualified; }).length,
    pendingComm:     all.filter(function (d) { return d.commStatus === 'pending'; }).reduce(function (s, d) { return s + d.commission; }, 0),
    pipeline: {
      'New':           all.filter(function (d) { return d.status === 'New'; }).length,
      'Confirmed':     all.filter(function (d) { return d.status === 'Confirmed'; }).length,
      'In Production': all.filter(function (d) { return d.status === 'In Production'; }).length,
      'Delivered':     all.filter(function (d) { return d.status === 'Delivered'; }).length
    },
    alerts: {
      designPending: all.filter(function (d) { return d.designStatus === 'uploaded'; }).length,
      inProduction:  all.filter(function (d) { return d.status === 'In Production'; }).length,
      delivered:     delivered.length
    }
  };
}

/* ── Session ────────────────────────────────── */
var _sess = { user: null };

/* ═══════════════════════════════════════════════
   API  — identical interface to server api.js
   ═══════════════════════════════════════════════ */
var API = {

  /* Session */
  setSession:     function (t, u) { _sess.user = u; },
  restoreSession: function () {
    try {
      var raw = localStorage.getItem('kb_session');
      if (raw) { _sess.user = JSON.parse(raw); return true; }
    } catch (e) {}
    return false;
  },
  clearSession: function () {
    _sess.user = null;
    localStorage.removeItem('kb_session');
  },
  getUser:    function () { return _sess.user; },
  isLoggedIn: function () { return !!_sess.user; },
  isAdmin:    function () { return _sess.user && _sess.user.role === 'admin'; },
  isAgent:    function () { return _sess.user && _sess.user.role === 'sales'; },
  userId:     function () { return _sess.user ? _sess.user.id : null; },

  /* Auth */
  auth: {
    login: function (email, password) {
      var user = _store.users().find(function (u) {
        return u.email.toLowerCase() === email.trim().toLowerCase();
      });
      if (!user)                         return _err('Incorrect email or password');
      if (!_verify(password, user.passHash)) return _err('Incorrect email or password');
      if (user.status !== 'active')      return _err('Account deactivated — contact admin');
      var safe = _safe(user);
      _sess.user = safe;
      localStorage.setItem('kb_session', JSON.stringify(safe));
      return _ok({ token: 'local', user: safe });
    },
    me: function () { return _ok(_sess.user); }
  },

  /* Dashboard */
  dashboard: function () {
    if (API.isAdmin()) return _ok(_adminDash());
    var mine = _store.deals().filter(function (d) { return d.agentId === API.userId(); });
    var pay  = _monthlyPayout(API.userId());
    return _ok({
      myDeals:     mine.length,
      myRevenue:   mine.reduce(function (s, d) { return s + d.total; }, 0),
      myComm:      pay.final,
      qualified:   pay.qualified,
      total:       pay.total,
      nextBonusAt: pay.nextBonusAt,
      pending: {
        designReview: mine.filter(function (d) { return d.designStatus === 'uploaded'; }).length,
        downpayment:  mine.filter(function (d) { return d.designStatus === 'approved' && !d.downPaid; }).length
      }
    });
  },

  /* Deals */
  deals: {
    list: function (params) {
      var list = _store.deals();
      if (params && params.status)     list = list.filter(function (d) { return d.status     === params.status; });
      if (params && params.commStatus) list = list.filter(function (d) { return d.commStatus === params.commStatus; });
      if (API.isAgent()) list = list.filter(function (d) { return d.agentId === API.userId(); });
      return _ok(list);
    },
    get: function (id) {
      var d = _store.deals().find(function (d) { return d.id === id; });
      return d ? _ok(d) : _err('Deal not found');
    },
    create: function (body) {
      var c = _calcDeal(body.books || 20);
      var deal = {
        id:             _store.nextId(),
        agentId:        body.agentId || API.userId(),
        customer:       body.customer,
        phone:          body.phone,
        books:          body.books || 20,
        total:          c.total,
        down:           c.down,
        downPaid:       false,
        designStatus:   'pending',
        designImage:    null,
        designFileName: null,
        status:         'New',
        notes:          body.notes || '',
        commission:     c.commission,
        commRate:       c.rateLabel,
        commStatus:     'pending',
        date:           new Date().toISOString().slice(0, 10)
      };
      var deals = _store.deals();
      deals.push(deal);
      _store.saveDeals(deals);
      return _ok(deal);
    },
    status: function (id, status) {
      var deals = _store.deals();
      var d = deals.find(function (x) { return x.id === id; });
      if (!d) return _err('Deal not found');
      d.status = status;
      _store.saveDeals(deals);
      return _ok(d);
    },
    design: function (id, body) {
      var deals = _store.deals();
      var d = deals.find(function (x) { return x.id === id; });
      if (!d) return _err('Deal not found');
      if (body.designImage !== undefined) {
        /* Store image separately to keep main deals array small */
        if (body.designImage) {
          try { localStorage.setItem('kb_img_' + id, body.designImage); } catch (e) {}
          d.designImage = '[image]';
        }
      }
      if (body.designFileName) d.designFileName = body.designFileName;
      if (body.designStatus)   d.designStatus   = body.designStatus;
      _store.saveDeals(deals);
      return _ok(d);
    },
    downpayment: function (id) {
      var deals = _store.deals();
      var d = deals.find(function (x) { return x.id === id; });
      if (!d) return _err('Deal not found');
      d.downPaid = true;
      _store.saveDeals(deals);
      return _ok(d);
    },
    designImg: function (id) {
      var d   = _store.deals().find(function (x) { return x.id === id; });
      var img = null;
      try { img = localStorage.getItem('kb_img_' + id); } catch (e) {}
      return _ok({ designImage: img, designFileName: d ? d.designFileName : null });
    }
  },

  /* Agents */
  agents: {
    list: function () {
      return _ok(_store.users().filter(function (u) { return u.role === 'sales'; }).map(_safe));
    },
    create: function (body) {
      var users = _store.users();
      if (users.find(function (u) { return u.email.toLowerCase() === body.email.toLowerCase(); }))
        return _err('Email already registered');
      if (!body.password || body.password.length < 8)
        return _err('Password must be at least 8 characters');

      var PALETTE  = ['#3b8bd4', '#1d9e75', '#ba7517', '#7c5cbf', '#b83a20', '#028090', '#e8593c'];
      var agents   = users.filter(function (u) { return u.role === 'sales'; });
      var autoInit = body.name.trim().split(/\s+/).map(function (n) { return n[0]; }).join('').toUpperCase().slice(0, 2);

      var user = {
        id:        'u' + Date.now(),
        name:      body.name.trim(),
        email:     body.email.trim().toLowerCase(),
        passHash:  _hash(body.password),
        role:      'sales',
        initials:  body.initials || autoInit,
        color:     body.color    || PALETTE[agents.length % PALETTE.length],
        status:    'active',
        channel:   body.channel  || 'WhatsApp',
        phone:     body.phone    || '',
        createdAt: new Date().toISOString().slice(0, 10)
      };
      users.push(user);
      _store.saveUsers(users);
      return _ok(_safe(user));
    },
    update: function (id, body) {
      var users = _store.users();
      var u = users.find(function (x) { return x.id === id; });
      if (!u) return _err('Agent not found');
      if (body.name)    u.name    = body.name.trim();
      if (body.email)   u.email   = body.email.trim().toLowerCase();
      if (body.phone)   u.phone   = body.phone;
      if (body.channel) u.channel = body.channel;
      _store.saveUsers(users);
      return _ok(_safe(u));
    },
    toggle: function (id) {
      var users = _store.users();
      var u = users.find(function (x) { return x.id === id; });
      if (!u) return _err('Agent not found');
      if (u.role === 'admin') return _err('Cannot toggle admin');
      u.status = u.status === 'active' ? 'inactive' : 'active';
      _store.saveUsers(users);
      return _ok(_safe(u));
    },
    password: function (id, pw) {
      if (!pw || pw.length < 8) return _err('Password must be at least 8 characters');
      var users = _store.users();
      var u = users.find(function (x) { return x.id === id; });
      if (!u) return _err('Agent not found');
      u.passHash = _hash(pw);
      _store.saveUsers(users);
      return _ok({ ok: true });
    },
    delete: function (id) {
      var users = _store.users();
      var idx   = users.findIndex(function (x) { return x.id === id; });
      if (idx === -1)              return _err('Agent not found');
      if (users[idx].role === 'admin') return _err('Cannot delete admin');
      users.splice(idx, 1);
      _store.saveUsers(users);
      return _ok({ ok: true });
    }
  },

  /* Admin profile */
  profile: function (body) {
    var users = _store.users();
    var admin = users.find(function (u) { return u.id === API.userId() && u.role === 'admin'; });
    if (!admin) return _err('Admin not found');
    if (body.name)     admin.name  = body.name.trim();
    if (body.email)    admin.email = body.email.trim().toLowerCase();
    if (body.password) {
      if (body.password.length < 8) return _err('Password must be at least 8 characters');
      admin.passHash = _hash(body.password);
    }
    _store.saveUsers(users);
    var safe = _safe(admin);
    Object.assign(_sess.user, safe);
    localStorage.setItem('kb_session', JSON.stringify(_sess.user));
    return _ok(safe);
  },

  /* Commissions */
  commissions: {
    my: function () {
      return _ok(_buildPerf(API.userId()));
    },
    all: function () {
      var agents = _store.users().filter(function (u) { return u.role === 'sales'; });
      return _ok(agents.map(function (a) { return _buildPerf(a.id); }));
    },
    approve: function (id) {
      var deals = _store.deals();
      var d = deals.find(function (x) { return x.id === id; });
      if (!d) return _err('Deal not found');
      d.commStatus = 'approved';
      _store.saveDeals(deals);
      return _ok({ ok: true, commStatus: 'approved' });
    },
    paid: function (id) {
      var deals = _store.deals();
      var d = deals.find(function (x) { return x.id === id; });
      if (!d) return _err('Deal not found');
      d.commStatus = 'paid';
      _store.saveDeals(deals);
      return _ok({ ok: true, commStatus: 'paid' });
    }
  }
};
