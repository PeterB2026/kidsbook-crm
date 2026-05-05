/* ═══════════════════════════════════════════════
   ui.js — Shared UI utilities
   ═══════════════════════════════════════════════ */
'use strict';

var UI = {

  /* ── Toast notifications ── */
  toast: function (msg, type) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className   = 'toast show' + (type ? ' toast-' + type : '');
    clearTimeout(t._tid);
    t._tid = setTimeout(function () { t.classList.remove('show'); }, 3000);
  },

  /* ── Format money ── */
  money: function (n) {
    return parseInt(n || 0).toLocaleString() + ' EGP';
  },

  /* ── Empty state ── */
  empty: function (msg) {
    return '<div class="empty-state"><div class="icon">📭</div><p>' + msg + '</p></div>';
  },

  /* ── Loading placeholder ── */
  loading: function (elId) {
    var el = document.getElementById(elId);
    if (el) el.innerHTML = '<div class="empty-state"><div class="icon" style="font-size:28px;animation:spin 1s linear infinite">⏳</div><p>Loading…</p></div>';
  },

  /* ── Alerts ── */
  alert: function (msg, type) {
    return '<div class="alert alert-' + (type || 'info') + '">' + msg + '</div>';
  },

  /* ── Badges ── */
  statusBadge: function (s) {
    var map = { New: 'badge-new', Confirmed: 'badge-confirmed', 'In Production': 'badge-production', Delivered: 'badge-delivered', Cancelled: 'badge-cancelled' };
    return '<span class="badge ' + (map[s] || 'badge-new') + '">' + s + '</span>';
  },

  designBadge: function (s) {
    var map   = { pending: 'badge-pending', uploaded: 'badge-uploaded', approved: 'badge-approved', rejected: 'badge-cancelled' };
    var label = { pending: 'Pending', uploaded: 'Uploaded', approved: 'Approved', rejected: 'Rejected' };
    return '<span class="badge ' + (map[s] || 'badge-pending') + '">' + (label[s] || s) + '</span>';
  },

  commBadge: function (s) {
    var map = { pending: 'badge-pending', approved: 'badge-approved', paid: 'badge-paid' };
    return '<span class="badge ' + (map[s] || 'badge-pending') + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</span>';
  },

  /* ── Metric card ── */
  metric: function (label, value, sub, cls) {
    return '<div class="metric-card ' + (cls || '') + '">' +
      '<div class="metric-label">' + label + '</div>' +
      '<div class="metric-value">' + value + '</div>' +
      '<div class="metric-sub">' + (sub || '') + '</div>' +
    '</div>';
  },

  /* ── Status flow ── */
  statusFlow: function (current) {
    var steps = ['New', 'Confirmed', 'In Production', 'Delivered'];
    var ci    = steps.indexOf(current);
    return '<div class="status-flow mb-16">' +
      steps.map(function (s, i) {
        var cls = i < ci ? 'done' : i === ci ? 'active' : '';
        return '<div class="status-step ' + cls + '">' +
          '<div class="status-step-bar"></div>' +
          '<div class="status-step-label">' + s + '</div>' +
        '</div>';
      }).join('') +
    '</div>';
  },

  /* ── Avatar ── */
  avatar: function (initials, color, size) {
    size = size || 'sm';
    return '<div class="avatar avatar-' + size + '" style="background:' + color + '22;color:' + color + '">' + initials + '</div>';
  },

  /* ── Deals table ── */
  dealsTable: function (deals, showAgent, agents) {
    if (!deals || !deals.length) return UI.empty('No deals found');
    return '<div class="table-wrap"><table><thead><tr>' +
      '<th>ID</th><th>Customer</th>' + (showAgent ? '<th>Agent</th>' : '') +
      '<th>Books</th><th>Total</th><th>Design</th><th>Down</th><th>Status</th><th>Comm.</th><th>Date</th><th></th>' +
    '</tr></thead><tbody>' +
    deals.map(function (d) {
      var agCell = '';
      if (showAgent && agents) {
        var ag = agents.find(function (a) { return a.id === d.agentId; });
        agCell = ag
          ? '<td><div class="flex items-center gap-8">' + UI.avatar(ag.initials, ag.color) + '<span>' + ag.name + '</span></div></td>'
          : '<td>' + d.agentId + '</td>';
      }
      return '<tr onclick="Pages.viewDeal(\'' + d.id + '\')" style="cursor:pointer">' +
        '<td class="font-mono text-xs color-accent">' + d.id + '</td>' +
        '<td><div class="font-med">' + d.customer + '</div><div class="text-xs text-muted">' + d.phone + '</div></td>' +
        (showAgent ? agCell : '') +
        '<td>' + d.books + '</td>' +
        '<td class="font-mono font-bold">' + UI.money(d.total) + '</td>' +
        '<td>' + UI.designBadge(d.designStatus) + '</td>' +
        '<td>' + (d.downPaid ? '<span class="badge badge-approved">Paid</span>' : '<span class="badge badge-pending">Pending</span>') + '</td>' +
        '<td>' + UI.statusBadge(d.status) + '</td>' +
        '<td class="font-mono text-sm">' + UI.money(d.commission) + '</td>' +
        '<td class="text-xs text-muted">' + d.date + '</td>' +
        '<td><button class="btn btn-sm" onclick="event.stopPropagation();Pages.viewDeal(\'' + d.id + '\')">View</button></td>' +
      '</tr>';
    }).join('') + '</tbody></table></div>';
  },

  /* ── Lightbox ── */
  lightbox: function (dataUrl, fname) {
    var old = document.getElementById('_lightbox'); if (old) old.remove();
    var isPdf = fname && fname.toLowerCase().endsWith('.pdf');
    var lb    = document.createElement('div');
    lb.id = '_lightbox';
    lb.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;cursor:pointer';
    lb.innerHTML = isPdf
      ? '<div style="background:#fff;border-radius:14px;padding:28px;text-align:center">' +
          '<div style="font-size:48px;margin-bottom:12px">📄</div>' +
          '<div style="font-weight:700;margin-bottom:16px">' + (fname || 'design.pdf') + '</div>' +
          '<a href="' + dataUrl + '" download="' + (fname || 'design.pdf') + '" style="background:#e8593c;color:#fff;padding:10px 22px;border-radius:8px;text-decoration:none;font-weight:700" onclick="event.stopPropagation()">⬇ Download</a>' +
          '<div style="margin-top:12px;color:#888;font-size:12px">Click outside to close</div></div>'
      : '<div style="max-width:90vw;max-height:90vh">' +
          '<img src="' + dataUrl + '" style="max-width:90vw;max-height:85vh;border-radius:10px;object-fit:contain;display:block">' +
          '<div style="color:#fff;text-align:center;margin-top:8px;font-size:12px;opacity:.6">' + (fname || '') + ' — Click to close</div></div>';
    lb.addEventListener('click', function () { lb.remove(); });
    document.body.appendChild(lb);
  }
};

/* ── Aliases for backwards compatibility ── */
UI.metricCard = UI.metric;
UI.loadEl     = UI.loading;
