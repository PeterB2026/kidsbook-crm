/* ═══════════════════════════════════════════════
   pages.js — All page render functions
   ═══════════════════════════════════════════════ */
'use strict';

/* ═══════════════════════════════════════════════
   renders.js — All page render functions
   ═══════════════════════════════════════════════ */

/* ── SHARED: deals table ─────────────────────── */
function dealsTable(deals, showAgent, agents) {
  if (!deals || !deals.length) return UI.empty('No deals found');
  return '<div class="table-wrap"><table><thead><tr>' +
    '<th>ID</th><th>Customer</th>' + (showAgent ? '<th>Agent</th>' : '') +
    '<th>Books</th><th>Total</th><th>Design</th><th>Down</th><th>Status</th><th>Comm.</th><th>Date</th><th></th>' +
  '</tr></thead><tbody>' +
  deals.map(function(d) {
    var agentName = '';
    if (showAgent && agents) {
      var ag = agents.find(function(a) { return a.id === d.agentId; });
      if (ag) agentName = '<div class="flex items-center gap-8"><div class="avatar avatar-sm" style="background:' + ag.color + '22;color:' + ag.color + '">' + ag.initials + '</div><span>' + ag.name + '</span></div>';
      else agentName = d.agentId;
    }
    return '<tr onclick="Pages.viewDeal(\'' + d.id + '\')" style="cursor:pointer">' +
      '<td class="font-mono text-xs color-accent">' + d.id + '</td>' +
      '<td><div class="font-med">' + d.customer + '</div><div class="text-xs text-muted">' + d.phone + '</div></td>' +
      (showAgent ? '<td>' + agentName + '</td>' : '') +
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
}

/* ── LOADING STATE ───────────────────────────── */
function loading(elId) {
  var el = document.getElementById(elId);
  if (el) el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--muted)"><div style="font-size:24px;margin-bottom:8px">⏳</div><p>Loading…</p></div>';
}

var Pages = {

  /* ══════════════════════════════════════════
     ADMIN DASHBOARD
  ══════════════════════════════════════════ */
  adminDash: function() {
    loading('admin-metrics');
    loading('admin-leaderboard');
    loading('admin-recent-deals');

    Promise.all([API.dashboard(), API.deals.list(), API.commissions.all()])
      .then(function(results) {
        var dash  = results[0];
        var deals = results[1];
        var perfs = results[2];

        document.getElementById('admin-metrics').innerHTML =
          UI.metricCard('Total Revenue',  UI.money(dash.totalRevenue), dash.totalDeals + ' deals total',              'mv-green')  +
          UI.metricCard('Net Profit',     UI.money(dash.netProfit),    'After print + commissions',                   'mv-accent') +
          UI.metricCard('Active Agents',  dash.activeAgents,           dash.qualifiedAgents + ' qualified this month','mv-blue')   +
          UI.metricCard('Pending Comm.',  UI.money(dash.pendingComm),  'Awaiting delivery confirm',                   'mv-amber');

        var ranked = perfs.slice().sort(function(a,b) { return b.total - a.total; });
        var medals = ['🥇','🥈','🥉'];
        document.getElementById('admin-leaderboard').innerHTML = ranked.map(function(r, i) {
          var rev = deals.filter(function(d){ return d.agentId === r.agentId; }).reduce(function(s,d){ return s+d.total; }, 0);
          return '<div class="flex items-center gap-12" style="padding:8px 0;border-bottom:1px solid var(--border);' + (i===ranked.length-1?'border:none':'') + '">' +
            '<span style="font-size:16px;width:24px">' + (medals[i]||'#'+(i+1)) + '</span>' +
            '<div class="avatar avatar-sm" style="background:' + (r.color||'#888') + '22;color:' + (r.color||'#888') + '">' + (r.initials||'?') + '</div>' +
            '<div style="flex:1"><div style="font-size:13px;font-weight:600">' + (r.name||r.agentId) + '</div><div class="text-xs text-muted">' + r.total + ' deals · ' + UI.money(rev) + '</div></div>' +
            (r.qualified ? '<span class="badge badge-approved">Qualified</span>' : '<span class="badge badge-pending">Below target</span>') +
          '</div>';
        }).join('') || UI.empty('No agents yet');

        var pipe  = dash.pipeline || {};
        var stages= ['New','Confirmed','In Production','Delivered'];
        var cols  = {'New':'#3b8bd4','Confirmed':'#ba7517','In Production':'#7c5cbf','Delivered':'#1d9e75'};
        var cnts  = stages.map(function(s){ return pipe[s]||0; });
        var mx    = Math.max.apply(null, cnts.concat([1]));
        document.getElementById('admin-pipeline').innerHTML = stages.map(function(s,i) {
          return '<div class="flex items-center gap-8" style="margin-bottom:8px">' +
            '<div style="width:100px;font-size:12px;color:var(--muted)">' + s + '</div>' +
            '<div style="flex:1"><div class="progress-bar"><div class="progress-fill" style="width:' + Math.round(cnts[i]/mx*100) + '%;background:' + cols[s] + '"></div></div></div>' +
            '<div style="width:20px;font-size:12px;font-weight:700;text-align:right">' + cnts[i] + '</div>' +
          '</div>';
        }).join('');

        var al = dash.alerts || {};
        document.getElementById('admin-alerts').innerHTML =
          (al.designPending ? UI.alert('🎨 ' + al.designPending + ' order(s) awaiting design approval', 'warn') : '') +
          (al.inProduction  ? UI.alert('📦 ' + al.inProduction + ' order(s) currently in production', 'info') : '') +
          UI.alert('✅ ' + (al.delivered||0) + ' deals delivered this month', 'success');

        API.agents.list().then(function(agents) {
          document.getElementById('admin-recent-deals').innerHTML = dealsTable(deals.slice(0,6), true, agents);
        }).catch(function() {
          document.getElementById('admin-recent-deals').innerHTML = dealsTable(deals.slice(0,6), false, []);
        });
      })
      .catch(function(e) { UI.toast('Failed to load dashboard: ' + e.message, 'error'); });
  },

  /* ══════════════════════════════════════════
     ALL DEALS (admin)
  ══════════════════════════════════════════ */
  _dealsFilter: '',
  deals: function() {
    loading('deals-table');
    var params = Pages._dealsFilter ? { status: Pages._dealsFilter } : {};
    Promise.all([API.deals.list(params), API.agents.list()])
      .then(function(r) { document.getElementById('deals-table').innerHTML = dealsTable(r[0], true, r[1]); })
      .catch(function(e) { UI.toast(e.message, 'error'); });
  },

  /* ══════════════════════════════════════════
     AGENTS (admin)
  ══════════════════════════════════════════ */
  agents: function() {
    loading('agents-list');
    Promise.all([API.agents.list(), API.commissions.all()])
      .then(function(r) {
        var agents = r[0], perfs = r[1];
        document.getElementById('agents-list').innerHTML = agents.map(function(a) {
          var p = perfs.find(function(x){ return x.agentId===a.id; }) || {total:0,final:0,bonus:0,qualified:false};
          return '<div class="card mb-12" style="border-left:3px solid ' + (p.qualified?'var(--green)':'var(--accent)') + '">' +
            '<div class="flex items-center gap-12 mb-12">' +
              '<div class="avatar avatar-md" style="background:' + a.color + '22;color:' + a.color + '">' + a.initials + '</div>' +
              '<div style="flex:1"><div style="font-weight:700">' + a.name + '</div><div class="text-xs text-muted">' + a.channel + ' · ' + a.email + '</div></div>' +
              (a.status==='active' ? '<span class="badge badge-approved">Active</span>' : '<span class="badge badge-inactive">Inactive</span>') +
            '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px">' +
              '<div style="text-align:center"><div class="text-xs text-muted">Deals</div><div class="font-bold font-mono">' + p.total + '</div></div>' +
              '<div style="text-align:center"><div class="text-xs text-muted">Payout</div><div style="font-weight:700;font-size:12px;color:var(--green);font-family:\'DM Mono\',monospace">' + UI.money(p.final) + '</div></div>' +
              '<div style="text-align:center"><div class="text-xs text-muted">Bonus</div><div style="font-weight:700;font-size:12px;color:var(--amber);font-family:\'DM Mono\',monospace">' + (p.bonus?'+'+UI.money(p.bonus):'—') + '</div></div>' +
            '</div>' +
            '<div class="progress-bar mb-8"><div class="progress-fill" style="width:' + Math.min(Math.round(p.total/15*100),100) + '%;background:' + (p.qualified?'var(--green)':'var(--accent)') + '"></div></div>' +
            '<div class="text-xs text-muted mb-12">' + p.total + '/15 deals this month</div>' +
            '<div class="flex gap-8" style="flex-wrap:wrap">' +
              '<button class="btn btn-sm ' + (a.status==='active'?'btn-danger':'btn-green') + '" onclick="Pages.toggleAgent(\'' + a.id + '\')">' + (a.status==='active'?'Deactivate':'Activate') + '</button>' +
              '<button class="btn btn-sm" onclick="Pages.openChangePwd(\'' + a.id + '\',\'' + a.name + '\')">🔑 Reset Password</button>' +
              '<button class="btn btn-sm btn-danger" onclick="Pages.confirmDeleteAgent(\'' + a.id + '\',\'' + a.name.replace(/'/g,"\\'") + '\')">🗑 Delete</button>' +
            '</div>' +
          '</div>';
        }).join('') || UI.empty('No agents yet. Click "+ Hire Agent" to add one.');
      }).catch(function(e) { UI.toast(e.message, 'error'); });
  },

  toggleAgent: function(id) {
    API.agents.toggle(id)
      .then(function() { UI.toast('Agent status updated ✓'); Pages.agents(); })
      .catch(function(e) { UI.toast(e.message, 'error'); });
  },

  confirmDeleteAgent: function(id, name) {
    if (!confirm('Delete agent "' + name + '"?\n\nThis cannot be undone. Their deals will remain in the system.')) return;
    API.agents.delete(id)
      .then(function() { UI.toast(name + ' deleted ✓'); Pages.agents(); })
      .catch(function(e) { UI.toast(e.message || 'Delete failed', 'error'); });
  },

  openChangePwd: function(id, name) {
    document.getElementById('pwd-agent-name').textContent = name;
    document.getElementById('pwd-agent-id').value = id;
    document.getElementById('pwd-new').value = '';
    document.getElementById('pwd-confirm').value = '';
    App.openModal('modal-change-pwd');
  },

  savePassword: function() {
    var id   = document.getElementById('pwd-agent-id').value;
    var pw   = document.getElementById('pwd-new').value;
    var conf = document.getElementById('pwd-confirm').value;
    if (!pw || pw.length < 8) { UI.toast('Password must be at least 8 characters', 'error'); return; }
    if (pw !== conf)           { UI.toast('Passwords do not match', 'error'); return; }
    API.agents.password(id, pw)
      .then(function() { App.closeModal('modal-change-pwd'); UI.toast('Password updated ✓'); })
      .catch(function(e) { UI.toast(e.message, 'error'); });
  },

  /* ══════════════════════════════════════════
     ADMIN PROFILE
  ══════════════════════════════════════════ */
  adminProfile: function() {
    var u = API.getUser() || {};
    var el;
    el = document.getElementById('prof-name');  if (el) el.value = u.name  || '';
    el = document.getElementById('prof-email'); if (el) el.value = u.email || '';
    el = document.getElementById('prof-pw1');   if (el) el.value = '';
    el = document.getElementById('prof-pw2');   if (el) el.value = '';
  },

  saveAdminProfile: function() {
    var name  = (document.getElementById('prof-name')  || {}).value || '';
    var email = (document.getElementById('prof-email') || {}).value || '';
    var pw    = (document.getElementById('prof-pw1')   || {}).value || '';
    var conf  = (document.getElementById('prof-pw2')   || {}).value || '';

    if (!name.trim() || !email.trim()) { UI.toast('Name and email are required', 'error'); return; }
    if (pw && pw.length < 8)           { UI.toast('Password must be at least 8 characters', 'error'); return; }
    if (pw && pw !== conf)             { UI.toast('Passwords do not match', 'error'); return; }

    var body = { name: name.trim(), email: email.trim() };
    if (pw) body.password = pw;

    var btn = document.getElementById('prof-save-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

    API.profile(body)
      .then(function(updated) {
        UI.toast('Profile saved ✓');
        var u = API.getUser();
        if (u) { u.name = updated.name; u.email = updated.email; }
        App.updateSidebar(updated);
        var el = document.getElementById('prof-pw1'); if (el) el.value = '';
        var el2= document.getElementById('prof-pw2'); if (el2) el2.value = '';
      })
      .catch(function(e) { UI.toast(e.message || 'Save failed', 'error'); })
      .finally(function() { if (btn) { btn.disabled = false; btn.textContent = '💾 Save Changes'; } });
  },

  /* ══════════════════════════════════════════
     COMMISSIONS (admin)
  ══════════════════════════════════════════ */
  _commTab: 'pending',
  commissions: function() {
    loading('comm-table');
    Promise.all([API.deals.list({ commStatus: Pages._commTab }), API.agents.list()])
      .then(function(r) {
        var deals = r[0], agents = r[1];
        if (!deals.length) { document.getElementById('comm-table').innerHTML = UI.empty('No commissions in this category'); return; }
        document.getElementById('comm-table').innerHTML = '<div class="table-wrap"><table><thead><tr>' +
          '<th>Agent</th><th>Deal</th><th>Customer</th><th>Books</th><th>Total</th><th>Rate</th><th>Commission</th><th>Status</th><th></th>' +
        '</tr></thead><tbody>' +
        deals.map(function(d) {
          var ag = agents.find(function(a){ return a.id===d.agentId; });
          var agHtml = ag ? '<div class="flex items-center gap-8"><div class="avatar avatar-sm" style="background:' + ag.color + '22;color:' + ag.color + '">' + ag.initials + '</div>' + ag.name + '</div>' : d.agentId;
          return '<tr>' +
            '<td>' + agHtml + '</td>' +
            '<td class="font-mono text-xs color-accent">' + d.id + '</td>' +
            '<td>' + d.customer + '</td>' +
            '<td>' + d.books + '</td>' +
            '<td class="font-mono">' + UI.money(d.total) + '</td>' +
            '<td><span class="badge badge-approved">' + d.commRate + '</span></td>' +
            '<td class="font-mono font-bold color-green">' + UI.money(d.commission) + '</td>' +
            '<td>' + UI.commBadge(d.commStatus) + '</td>' +
            '<td class="flex gap-8">' +
              (d.commStatus==='pending'&&d.status==='Delivered' ? '<button class="btn btn-sm btn-green" onclick="Pages.approveComm(\'' + d.id + '\')">Approve</button>' : '') +
              (d.commStatus==='approved' ? '<button class="btn btn-sm" onclick="Pages.markCommPaid(\'' + d.id + '\')">Mark Paid</button>' : '') +
            '</td>' +
          '</tr>';
        }).join('') + '</tbody></table></div>';
      }).catch(function(e) { UI.toast(e.message, 'error'); });
  },

  switchCommTab: function(el, tab) {
    document.querySelectorAll('.tab-btn').forEach(function(t) { t.classList.remove('active'); });
    el.classList.add('active');
    Pages._commTab = tab;
    Pages.commissions();
  },

  approveComm: function(id) {
    API.commissions.approve(id).then(function(){ UI.toast('Commission approved ✓'); Pages.commissions(); }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  markCommPaid: function(id) {
    API.commissions.paid(id).then(function(){ UI.toast('Marked as paid ✓'); Pages.commissions(); }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     DESIGN HUB (admin)
  ══════════════════════════════════════════ */
  designHub: function() {
    loading('design-hub-cards');
    API.deals.list().then(function(deals) {
      var active = deals.filter(function(d){ return d.status!=='Delivered'&&d.status!=='Cancelled'; });
      if (!active.length) { document.getElementById('design-hub-cards').innerHTML = UI.empty('No active orders require design'); return; }
      document.getElementById('design-hub-cards').innerHTML = active.map(function(d) {
        var hasImg = d.designImage === '[image]';
        return '<div class="card">' +
          '<div class="flex items-center gap-8 mb-8">' +
            '<div class="font-bold color-accent">' + d.id + '</div><div class="text-sm">— ' + d.customer + '</div>' +
            '<div class="ml-auto">' + UI.designBadge(d.designStatus) + '</div>' +
          '</div>' +
          '<div class="text-xs text-muted mb-12">' + d.books + ' books · ' + UI.money(d.total) + (d.designFileName?' · '+d.designFileName:'') + '</div>' +
          '<div class="design-preview-box ' + (hasImg?'has-image':'') + '" id="dpbox-' + d.id + '" onclick="Pages.loadAndPreview(\'' + d.id + '\')">' +
            (hasImg ? '<span style="font-size:26px">🖼️</span><span>Click to view uploaded design</span>' :
                      '<span style="font-size:26px">📤</span><span>No design yet</span>') +
          '</div>' +
          '<div class="flex gap-8 mt-12">' +
            '<button class="btn btn-primary" style="flex:1" onclick="Pages.triggerUpload(\'' + d.id + '\')">📁 ' + (hasImg?'Re-upload':'Upload Design') + '</button>' +
            (d.designStatus==='uploaded' ? '<button class="btn btn-green" style="flex:1" onclick="Pages.adminApproveDesign(\'' + d.id + '\')">✅ Approve</button>' : '') +
          '</div>' +
          (!d.downPaid&&d.designStatus==='approved' ? UI.alert('💰 Waiting for 50% downpayment (' + UI.money(d.down) + ')', 'warn') : '') +
        '</div>';
      }).join('');
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  triggerUpload: function(dealId) {
    var old = document.getElementById('_file_input'); if (old) old.remove();
    var inp = document.createElement('input');
    inp.type='file'; inp.id='_file_input'; inp.accept='image/*,.pdf';
    inp.style.cssText='position:fixed;opacity:0;pointer-events:none;top:0;left:0';
    document.body.appendChild(inp);
    inp.addEventListener('change', function() {
      var file = inp.files[0]; if (!file) return;
      if (file.size > 10*1024*1024) { UI.toast('File too large — max 10MB','error'); inp.remove(); return; }
      UI.toast('Uploading…','info');
      var reader = new FileReader();
      reader.onload = function(e) {
        API.deals.design(dealId, {designImage:e.target.result,designFileName:file.name,designStatus:'uploaded'})
          .then(function(){ UI.toast('Design uploaded ✓ 🎨'); Pages.designHub(); })
          .catch(function(err){ UI.toast(err.message,'error'); });
        inp.remove();
      };
      reader.readAsDataURL(file);
    });
    inp.click();
  },

  loadAndPreview: function(dealId) {
    UI.toast('Loading preview…','info');
    API.deals.designImg(dealId).then(function(data) {
      if (!data.designImage) { UI.toast('No design uploaded yet','info'); return; }
      Pages._showLightbox(data.designImage, data.designFileName);
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  _showLightbox: function(dataUrl, fname) {
    var old = document.getElementById('_lightbox'); if (old) old.remove();
    var isPdf = fname && fname.toLowerCase().endsWith('.pdf');
    var lb = document.createElement('div');
    lb.id = '_lightbox';
    lb.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;cursor:pointer';
    lb.innerHTML = isPdf
      ? '<div style="background:#fff;border-radius:12px;padding:24px;text-align:center">' +
          '<div style="font-size:48px;margin-bottom:12px">📄</div>' +
          '<div style="font-weight:600;margin-bottom:16px">' + (fname||'design.pdf') + '</div>' +
          '<a href="' + dataUrl + '" download="' + (fname||'design.pdf') + '" style="background:var(--accent);color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:600" onclick="event.stopPropagation()">⬇ Download</a>' +
          '<div style="margin-top:12px;color:#888;font-size:12px">Click outside to close</div></div>'
      : '<div style="position:relative;max-width:90vw;max-height:90vh">' +
          '<img src="' + dataUrl + '" style="max-width:90vw;max-height:85vh;border-radius:10px;object-fit:contain;display:block">' +
          '<div style="color:#fff;text-align:center;margin-top:8px;font-size:12px;opacity:.7">' + (fname||'') + ' — Click to close</div></div>';
    lb.addEventListener('click', function(){ lb.remove(); });
    document.body.appendChild(lb);
  },

  adminApproveDesign: function(dealId) {
    API.deals.design(dealId, {designStatus:'approved'})
      .then(function(){ UI.toast('Design marked as approved ✓'); Pages.designHub(); })
      .catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     REPORTS (admin)
  ══════════════════════════════════════════ */
  reports: function() {
    loading('report-metrics');
    Promise.all([API.dashboard(), API.commissions.all()])
      .then(function(r) {
        var dash = r[0], perfs = r[1];
        document.getElementById('report-metrics').innerHTML =
          UI.metricCard('Total Revenue',    UI.money(dash.totalRevenue), dash.totalDeals + ' deals', 'mv-green') +
          UI.metricCard('Net Profit',       UI.money(dash.netProfit),    dash.netProfit>=50000?'✅ Target hit!':'⚠ Below 50K', 'mv-blue') +
          UI.metricCard('Commissions Paid', UI.money(perfs.reduce(function(s,p){ return s+(p.qualified?p.final:0); },0)), 'Qualified agents', 'mv-amber') +
          UI.metricCard('Qualified Agents', dash.qualifiedAgents, 'of ' + dash.activeAgents + ' active', 'mv-accent');

        document.getElementById('report-table').innerHTML = '<div class="table-wrap"><table><thead><tr>' +
          '<th>#</th><th>Agent</th><th>Deals</th><th>Small</th><th>Medium</th><th>Base Comm</th><th>Bonus</th><th>Penalty</th><th>Payout</th><th>Qualified</th>' +
        '</tr></thead><tbody>' +
        perfs.map(function(p, i) {
          return '<tr>' +
            '<td>' + (i+1) + '</td>' +
            '<td><div class="flex items-center gap-8"><div class="avatar avatar-sm" style="background:' + (p.color||'#888') + '22;color:' + (p.color||'#888') + '">' + (p.initials||'?') + '</div>' + (p.name||p.agentId) + '</div></td>' +
            '<td class="font-bold">' + p.total + '</td>' +
            '<td>' + p.small  + (p.small>=3?' ✓':' ⚠') + '</td>' +
            '<td>' + p.medium + (p.medium>=3?' ✓':' ⚠') + '</td>' +
            '<td class="font-mono">' + UI.money(p.base) + '</td>' +
            '<td class="font-mono" style="color:var(--amber)">'  + (p.bonus  ?'+'+UI.money(p.bonus)  :'—') + '</td>' +
            '<td class="font-mono" style="color:var(--accent)">' + (p.penalty?'-'+UI.money(p.penalty):'—') + '</td>' +
            '<td class="font-mono font-bold color-green">' + UI.money(p.final) + '</td>' +
            '<td>' + (p.qualified?'<span class="badge badge-approved">✓ Yes</span>':'<span class="badge badge-pending">✗ No</span>') + '</td>' +
          '</tr>';
        }).join('') + '</tbody></table></div>';
      }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  exportCSV: function() {
    API.commissions.all().then(function(perfs) {
      var rows = ['Agent,Deals,Small,Medium,Base,Bonus,Penalty,Payout,Qualified'];
      perfs.forEach(function(p) {
        rows.push([p.name||p.agentId,p.total,p.small,p.medium,p.base,p.bonus,p.penalty,p.final,p.qualified?'Yes':'No'].join(','));
      });
      var blob = new Blob([rows.join('\n')], {type:'text/csv'});
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'KidsBook_Report.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      UI.toast('Report exported ✓');
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     DEAL DETAIL MODAL
  ══════════════════════════════════════════ */
  viewDeal: function(id) {
    document.getElementById('dd-title').textContent = 'Loading…';
    document.getElementById('dd-body').innerHTML = '<div style="text-align:center;padding:30px;color:var(--muted)">⏳ Loading…</div>';
    App.openModal('modal-deal-detail');

    API.deals.get(id).then(function(d) {
      document.getElementById('dd-title').textContent = d.customer + ' — ' + d.books + ' Books';
      var isAdmin = API.isAdmin();
      document.getElementById('dd-body').innerHTML =
        UI.statusFlow(d.status) +
        '<div class="grid-2 mb-16">' +
          '<div><div class="text-xs text-muted">Customer</div><div class="font-med">' + d.customer + '</div><div class="text-xs text-muted">' + d.phone + '</div></div>' +
          '<div><div class="text-xs text-muted">Package</div><div class="font-med">' + d.books + ' books · ' + UI.money(d.total) + '</div></div>' +
          '<div><div class="text-xs text-muted">Design</div>' + UI.designBadge(d.designStatus) + '</div>' +
          '<div><div class="text-xs text-muted">Downpayment</div>' + (d.downPaid?'<span class="badge badge-approved">✓ Paid — '+UI.money(d.down)+'</span>':'<span class="badge badge-pending">Pending — '+UI.money(d.down)+'</span>') + '</div>' +
          '<div><div class="text-xs text-muted">Commission</div><div class="font-med color-green">' + UI.money(d.commission) + ' (' + d.commRate + ') ' + UI.commBadge(d.commStatus) + '</div></div>' +
          '<div><div class="text-xs text-muted">Date</div><div class="font-med">' + d.date + '</div></div>' +
        '</div>' +
        (d.notes ? UI.alert('📝 ' + d.notes, 'info') + '<br>' : '') +
        (d.designImage==='[image]' ? '<button class="btn mb-12" onclick="Pages.loadAndPreview(\'' + d.id + '\')">🔍 View Design Image</button><br>' : '') +
        (isAdmin ? '<div style="border-top:1px solid var(--border);padding-top:16px">' +
          '<h3 class="mb-8">Update Status</h3>' +
          '<div class="flex gap-8 mt-8">' +
            '<select class="form-control" id="dd-status-sel" style="flex:1">' +
              ['New','Confirmed','In Production','Delivered','Cancelled'].map(function(s){
                return '<option' + (d.status===s?' selected':'') + '>' + s + '</option>';
              }).join('') +
            '</select>' +
            '<button class="btn btn-primary" onclick="Pages.updateDealStatus(\'' + d.id + '\')">Update</button>' +
          '</div>' +
          '<div class="flex gap-8 mt-8">' +
            (d.designStatus!=='approved' ? '<button class="btn btn-sm" onclick="App.closeModal(\'modal-deal-detail\');Pages.triggerUpload(\'' + d.id + '\')">📤 Upload Design</button>' : '') +
            (!d.downPaid ? '<button class="btn btn-sm btn-green" onclick="Pages.confirmDown(\'' + d.id + '\')">💰 Confirm Downpayment</button>' : '') +
            (d.commStatus==='pending'&&d.status==='Delivered' ? '<button class="btn btn-sm btn-green" onclick="Pages.approveComm(\'' + d.id + '\')">✓ Approve Commission</button>' : '') +
          '</div>' +
          UI.alert('Commission activates when: Delivered + Downpayment confirmed + Design approved', 'info') +
        '</div>' : '');
    }).catch(function(e) {
      document.getElementById('dd-body').innerHTML = UI.alert('Failed to load deal: ' + e.message, 'error');
    });
  },

  updateDealStatus: function(id) {
    var sel = document.getElementById('dd-status-sel'); if (!sel) return;
    API.deals.status(id, sel.value)
      .then(function(){ App.closeModal('modal-deal-detail'); UI.toast('Status updated: ' + sel.value + ' ✓'); Pages.adminDash(); if (App.currentPage==='deals') Pages.deals(); })
      .catch(function(e){ UI.toast(e.message,'error'); });
  },

  confirmDown: function(id) {
    API.deals.downpayment(id)
      .then(function(){ App.closeModal('modal-deal-detail'); UI.toast('Downpayment confirmed ✓'); Pages.adminDash(); })
      .catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     NEW DEAL MODAL
  ══════════════════════════════════════════ */
  openNewDeal: function() {
    ['deal-name','deal-phone','deal-notes'].forEach(function(id){ var el=document.getElementById(id); if (el) el.value=''; });
    var sel = document.getElementById('deal-pkg'); if (sel) sel.value = '20';
    Pages.calcDeal();

    if (API.isAdmin()) {
      var agWrap = document.getElementById('deal-agent-wrap');
      var agSel  = document.getElementById('deal-agent-sel');
      if (agWrap && agSel) {
        agWrap.style.display = 'block';
        API.agents.list().then(function(agents) {
          agSel.innerHTML = agents.filter(function(a){ return a.status==='active'; }).map(function(a){
            return '<option value="' + a.id + '">' + a.name + '</option>';
          }).join('');
        }).catch(function(){ agSel.innerHTML = '<option>No agents found</option>'; });
      }
    } else {
      var agWrap2 = document.getElementById('deal-agent-wrap');
      if (agWrap2) agWrap2.style.display = 'none';
    }
    App.openModal('modal-new-deal');
  },

  calcDeal: function() {
    var pkgEl = document.getElementById('deal-pkg'); if (!pkgEl) return;
    var books = parseInt(pkgEl.value);
    var rates = { 10:[2500,'8%',200], 20:[5000,'10%',500], 30:[7500,'15%',1125] };
    var v = rates[books] || [5000,'10%',500];
    var cv=document.getElementById('calc-value'); if (cv) cv.textContent=v[0].toLocaleString()+' EGP';
    var cr=document.getElementById('calc-rate');  if (cr) cr.textContent=v[1]+' → '+v[2].toLocaleString()+' EGP';
    var cd=document.getElementById('calc-down');  if (cd) cd.textContent=(v[0]/2).toLocaleString()+' EGP';
  },

  saveDeal: function() {
    var name    = (document.getElementById('deal-name')      ||{}).value||'';
    var phone   = (document.getElementById('deal-phone')     ||{}).value||'';
    var books   = parseInt((document.getElementById('deal-pkg')||{}).value||'20');
    var notes   = (document.getElementById('deal-notes')     ||{}).value||'';
    var agentId = API.isAdmin() ? ((document.getElementById('deal-agent-sel')||{}).value||API.userId()) : API.userId();
    if (!name.trim()||!phone.trim()) { UI.toast('Customer name and phone are required','error'); return; }
    var btn = document.getElementById('save-deal-btn'); if (btn) { btn.disabled=true; btn.textContent='Saving…'; }
    API.deals.create({ customer:name.trim(), phone:phone.trim(), books:books, notes:notes.trim(), agentId:agentId })
      .then(function(){
        App.closeModal('modal-new-deal');
        UI.toast('Deal created for ' + name.trim() + '! 🎉');
        if (API.isAdmin()) Pages.adminDash(); else Pages.agentDash();
        if (App.currentPage==='deals') Pages.deals();
        if (App.currentPage==='myDeals') Pages.myDeals();
      })
      .catch(function(e){ UI.toast(e.message,'error'); })
      .finally(function(){ if (btn){ btn.disabled=false; btn.textContent='Create Deal'; } });
  },

  /* ══════════════════════════════════════════
     SAVE NEW AGENT
  ══════════════════════════════════════════ */
  saveAgent: function() {
    var name    = (document.getElementById('agent-name')  ||{}).value||'';
    var email   = (document.getElementById('agent-email') ||{}).value||'';
    var phone   = (document.getElementById('agent-phone') ||{}).value||'';
    var pass    = (document.getElementById('agent-pass')  ||{}).value||'';
    var channel = (document.getElementById('agent-ch')    ||{}).value||'';
    if (!name.trim()||!email.trim()||!pass.trim()) { UI.toast('Name, email and password required','error'); return; }
    if (pass.length<8) { UI.toast('Password must be at least 8 characters','error'); return; }
    var btn = document.getElementById('save-agent-btn'); if (btn){ btn.disabled=true; btn.textContent='Saving…'; }
    API.agents.create({ name:name.trim(), email:email.trim(), password:pass, phone:phone.trim(), channel:channel })
      .then(function(){
        App.closeModal('modal-new-agent');
        ['agent-name','agent-email','agent-phone','agent-pass'].forEach(function(id){ var el=document.getElementById(id); if (el) el.value=''; });
        UI.toast(name.trim() + ' added as Sales Agent ✓');
        Pages.agents();
      })
      .catch(function(e){ UI.toast(e.message,'error'); })
      .finally(function(){ if (btn){ btn.disabled=false; btn.textContent='Create Agent'; } });
  },

  /* ══════════════════════════════════════════
     AGENT DASHBOARD
  ══════════════════════════════════════════ */
  agentDash: function() {
    loading('agent-metrics');
    Promise.all([API.dashboard(), API.deals.list()])
      .then(function(r) {
        var dash=r[0], deals=r[1], p=dash;
        var pct = Math.min((p.total||0)/10*100, 100);
        document.getElementById('agent-metrics').innerHTML =
          UI.metricCard('My Deals',      p.myDeals,             'Target: 10 ' + (p.qualified?'✅ Qualified!':'⚠ Not yet'),                                                 'mv-green') +
          UI.metricCard('My Revenue',    UI.money(p.myRevenue),  'Total generated',                                                                                          'mv-blue') +
          UI.metricCard('My Commission', UI.money(p.myComm),     p.qualified?'Scheduled for payout':'Need 10 deals to qualify',                                              'mv-amber') +
          UI.metricCard('Next Bonus',    p.nextBonusAt?p.nextBonusAt+' deals':'Max ✓', p.nextBonusAt?'→ +'+(p.nextBonusAt>=15?'1,000':'500')+' EGP':'All bonuses achieved', 'mv-accent');

        document.getElementById('agent-progress').innerHTML =
          '<div class="flex items-center gap-8 mb-8"><span class="text-sm">Progress to 10 deals</span><span class="text-sm font-bold ml-auto">' + (p.total||0) + ' / 10</span></div>' +
          '<div class="progress-bar mb-12"><div class="progress-fill" style="width:' + pct + '%;background:' + (p.qualified?'var(--green)':'var(--accent)') + '"></div></div>' +
          (p.qualified ? UI.alert('✅ Commission unlocked! You qualified this month.','success') : UI.alert('⚠ Need ' + (10-(p.total||0)) + ' more deal(s) to qualify.','danger')) +
          (p.nextBonusAt ? UI.alert('⭐ ' + (p.nextBonusAt-(p.total||0)) + ' more deal(s) → +'+(p.nextBonusAt>=15?'1,000':'500')+' EGP bonus!','info') : UI.alert('🏆 Maximum bonus achieved!','success'));

        var pending=p.pending||{}, alerts='';
        if (pending.designReview) alerts += UI.alert('🖼️ ' + pending.designReview + ' design(s) ready — review with customer. <button class="btn-ghost" onclick="App.go(\'deRev\')">Review →</button>','warn');
        if (pending.downpayment)  alerts += UI.alert('💰 ' + pending.downpayment + ' order(s) waiting for downpayment.','warn');
        deals.filter(function(d){ return d.commStatus==='approved'; }).forEach(function(d){
          alerts += UI.alert('✅ ' + d.customer + ' — Commission ' + UI.money(d.commission) + ' approved!','success');
        });
        document.getElementById('agent-alerts').innerHTML = alerts || UI.alert('✅ No pending actions — great work!','success');
      })
      .catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     MY DEALS (agent)
  ══════════════════════════════════════════ */
  myDeals: function() {
    loading('my-deals-table');
    API.deals.list().then(function(deals){
      document.getElementById('my-deals-table').innerHTML = dealsTable(deals, false, []);
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     MY COMMISSION (agent)
  ══════════════════════════════════════════ */
  myCommission: function() {
    loading('my-comm-summary');
    API.commissions.my().then(function(p) {
      document.getElementById('my-comm-summary').innerHTML =
        '<div class="stat-row"><span>Total deals</span><span class="font-bold">' + p.total + '</span></div>' +
        '<div class="stat-row"><span>Small (10 books)</span><span>' + p.small + (p.small>=3?' ✓':' ⚠ need '+(3-p.small)) + '</span></div>' +
        '<div class="stat-row"><span>Medium (20 books)</span><span>' + p.medium + (p.medium>=3?' ✓':' ⚠ need '+(3-p.medium)) + '</span></div>' +
        '<div class="stat-row"><span>Base commission</span><span class="font-mono font-bold">' + UI.money(p.base) + '</span></div>' +
        '<div class="stat-row"><span>Mix penalty</span><span class="font-mono" style="color:var(--accent)">' + (p.penalty?'-'+UI.money(p.penalty):'None ✓') + '</span></div>' +
        '<div class="stat-row"><span>Performance bonus</span><span class="font-mono" style="color:var(--amber)">' + (p.bonus?'+'+UI.money(p.bonus):'—') + '</span></div>' +
        '<div class="stat-row"><span style="font-weight:700">Final payout</span><span class="font-mono font-bold" style="font-size:17px;color:' + (p.qualified?'var(--green)':'var(--accent)') + '">' + UI.money(p.final) + '</span></div>' +
        (p.qualified ? UI.alert('✅ Qualified! Paid 1st–5th next month.','success') : UI.alert('⚠ Below 10 deals — no commission this month','danger'));

      var steps = [
        {l:'Deals closed',          s:'Orders logged',         d:p.total>0},
        {l:'Designs approved',      s:'Customers confirmed',   d:p.total>2},
        {l:'Downpayments collected',s:'50% per deal',          d:p.total>4},
        {l:'Orders delivered',      s:'Fully completed',       d:p.qualified},
        {l:'Commission calculated', s:'Admin monthly calc',    d:p.qualified},
        {l:'Payout — 1st–5th',      s:UI.money(p.final)+' transferred', d:false}
      ];
      var fi = steps.findIndex(function(x){ return !x.d; });
      document.getElementById('my-comm-timeline').innerHTML = steps.map(function(s,i){
        var cls = s.d?'dot-done':i===fi?'dot-active':'dot-pending';
        return '<div class="timeline-item"><div class="timeline-dot '+cls+'">'+(s.d?'✓':'○')+'</div><div class="timeline-content"><div class="timeline-title">'+s.l+'</div><div class="timeline-sub">'+s.s+'</div></div></div>';
      }).join('');
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     DESIGN REVIEW (agent)
  ══════════════════════════════════════════ */
  designReview: function() {
    loading('design-review-cards');
    API.deals.list().then(function(deals) {
      var active = deals.filter(function(d){ return d.status!=='Delivered'&&d.status!=='Cancelled'; });
      if (!active.length) { document.getElementById('design-review-cards').innerHTML = UI.empty('No active orders to review'); return; }
      document.getElementById('design-review-cards').innerHTML = active.map(function(d){
        var hasImg = d.designImage==='[image]';
        return '<div class="card">' +
          '<div class="flex items-center gap-8 mb-8"><div class="font-bold color-accent">'+d.id+'</div><div>'+d.customer+'</div><div class="ml-auto">'+UI.designBadge(d.designStatus)+'</div></div>' +
          '<div class="text-xs text-muted mb-12">'+d.books+' books · '+UI.money(d.total)+' · Down: '+(d.downPaid?'✅ Paid':'⏳ Pending')+(d.designFileName?' · '+d.designFileName:'')+'</div>' +
          '<div class="design-preview-box mb-12" onclick="'+(hasImg?'Pages.loadAndPreview(\''+d.id+'\')':'void 0')+'">' +
            (hasImg?'<span style="font-size:26px">🖼️</span><span>Tap to view design — confirm with customer</span>':'<span style="font-size:26px">⏳</span><span>Waiting for admin to upload design</span>') +
          '</div>' +
          (d.designStatus==='uploaded'&&hasImg ? UI.alert('📲 Show this design to <b>'+d.customer+'</b> for approval','warn')+
            '<div class="flex gap-8 mt-8">'+
              '<button class="btn btn-green" style="flex:1" onclick="Pages.agentApproveDesign(\''+d.id+'\')">✅ Customer Approved</button>'+
              '<button class="btn btn-danger" style="flex:1" onclick="Pages.agentRejectDesign(\''+d.id+'\')">❌ Request Changes</button>'+
            '</div>' : '') +
          (d.designStatus==='approved'&&!d.downPaid ? '<button class="btn btn-primary mt-8" style="width:100%" onclick="Pages.agentConfirmDown(\''+d.id+'\')">💰 Mark Downpayment Received</button>' : '') +
          (d.designStatus==='approved'&&d.downPaid  ? UI.alert('✅ Approved + Paid — production started!','success') : '') +
        '</div>';
      }).join('');
    }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  agentApproveDesign: function(id) {
    API.deals.design(id, {designStatus:'approved'}).then(function(){ UI.toast('Design approved! Collect downpayment ✓'); Pages.designReview(); Pages.agentDash(); }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  agentRejectDesign: function(id) {
    API.deals.design(id, {designStatus:'approved'}).then(function(){ UI.toast('Revision requested — admin will update','warn'); Pages.designReview(); }).catch(function(e){ UI.toast(e.message,'error'); });
  },

  agentConfirmDown: function(id) {
    API.deals.downpayment(id)
      .then(function(){ return API.deals.status(id,'In Production'); })
      .then(function(){ UI.toast('Downpayment recorded! Production started 🏭'); Pages.designReview(); Pages.agentDash(); })
      .catch(function(e){ UI.toast(e.message,'error'); });
  },

  /* ══════════════════════════════════════════
     WHATSAPP SCRIPTS
  ══════════════════════════════════════════ */
  _waScripts: [
    {t:'1. First Contact',      m:'Hello 👋\nThank you for your interest in our customized kids coloring books 🎨\n\nWe create personalized books with your child\'s name and theme 💖\n\n📦 Packages:\n• 10 books – 2,500 EGP\n• 20 books – 5,000 EGP\n• 30 books – 7,500 EGP\n\n🚚 Delivery: 2–5 working days after design approval\n\nWould you like help choosing? 🙂'},
    {t:'2. Design Preview',     m:'Here is your custom design preview 🎨✨\n\nPlease check carefully:\n✅ Approve\n❌ Request changes\n\nWe\'ll only proceed after your confirmation 👍'},
    {t:'3. Downpayment',        m:'Thank you for approving the design ✅\n\nTo start production we need 50% downpayment:\n💰 Amount: [AMOUNT] EGP\n\nOnce received, printing begins immediately 🏭\n📦 Delivery within 2–5 working days'},
    {t:'4. Production Started', m:'Your order is now in production 🏭✨\n\nPrinting your books with care 🎨\n\n📦 Expected delivery: 2–5 working days 👍'},
    {t:'5. Out for Delivery',   m:'Great news 🎉\n\nYour order is out for delivery 🚚\n\nPlease ensure someone is available.\nRemaining balance due upon delivery 💰'},
    {t:'6. After Delivery',     m:'We hope you loved your order 💖\n\nThank you for choosing us 🙏\n\nWe\'d love your feedback ⭐\n\nReferrals get a special discount! 🎁'},
    {t:'7. Revision Requested', m:'No problem at all 👍\n\nPlease tell us what changes you\'d like and we\'ll update the design asap 🎨\n\nYour satisfaction is our priority 💯'},
    {t:'8. Payment Reminder',   m:'Friendly reminder 😊\n\nWe\'re ready to start — just waiting for downpayment confirmation 💰\n\nOnce received we proceed immediately 🚚'}
  ],

  whatsapp: function() {
    var el = document.getElementById('wa-cards'); if (!el) return;
    el.innerHTML = Pages._waScripts.map(function(w, i) {
      return '<div class="card">' +
        '<div class="card-title">' + w.t + '</div>' +
        '<div class="wa-screen"><div class="wa-bubble">' + w.m.replace(/\n/g,'<br>') + '<div class="wa-time">Now ✓✓</div></div></div>' +
        '<button class="btn w-full mt-8" style="width:100%" onclick="Pages.copyWA(' + i + ')">📋 Copy Message</button>' +
      '</div>';
    }).join('');
  },

  copyWA: function(i) {
    var txt = Pages._waScripts[i].m;
    var fallback = function() {
      var ta = document.createElement('textarea'); ta.value = txt;
      ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); UI.toast('Copied! ✓'); } catch(e) { UI.toast('Copy failed','error'); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function(){ UI.toast('Copied! ✓'); }).catch(fallback);
    } else fallback();
  }
};
