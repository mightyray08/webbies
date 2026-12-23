/* ==========================================================================
   PetroKeep CMMS — Main Application Controller
   ========================================================================== */

(function () {
  'use strict';

  const D = window.PetroData;
  const UI = window.PetroUI;
  const Charts = window.PetroCharts;

  const state = {
    store: D.loadStore(),
    activeView: 'dashboard',
    facilityFilter: 'ALL',
    searchQuery: '',
    equipmentLayout: 'table',
    eqCategoryFilter: 'ALL',
    eqStatusFilter: 'ALL',
    eqCritFilter: 'ALL',
    faultSeverityFilter: 'ALL',
    faultStatusFilter: 'ACTIVE',
    scheduleTab: 'overdue',
    calendarDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    historyTypeFilter: 'ALL',
    historyRangeFilter: 'ALL',
    reportType: 'executive',
    reportFacility: 'ALL',
    reportCategory: 'ALL',
    reportCriticality: 'ALL',
    reportFrom: D.daysFromToday(-180),
    reportTo: D.daysFromToday(0)
  };

  const VIEW_META = {
    dashboard: {
      title: 'Operations Overview',
      subtitle: 'Real-time asset reliability, overdue alerts, and maintenance control'
    },
    equipment: {
      title: 'Equipment Registry',
      subtitle: 'Master catalog of registered petroleum assets, specs, and criticality tiers'
    },
    faults: {
      title: 'Fault Log & Defects',
      subtitle: 'Report, prioritize, investigate, and close equipment faults and HSE hazards'
    },
    schedule: {
      title: 'Maintenance Schedule & Overdue',
      subtitle: 'Manage PM dates, monitor overdue watchlists, and record completions'
    },
    history: {
      title: 'Maintenance History Ledger',
      subtitle: 'Complete audit trail of work orders, PTW references, downtime, and spend'
    },
    reports: {
      title: 'Maintenance Reports & Audits',
      subtitle: 'Generate executive, compliance, fault, and cost reports ready for PDF or CSV'
    }
  };

  // ---------- Helpers & Scoped Collections ----------

  function assetById(id) {
    return state.store.equipment.find((e) => e.id === id) || null;
  }

  function isDecommissioned(asset) {
    return asset.status === 'Decommissioned';
  }

  function isOverdue(asset) {
    if (!asset || isDecommissioned(asset)) return false;
    const d = D.daysUntil(asset.nextMaintenanceDate);
    return d !== null && d < 0;
  }

  function isDueWithin(asset, days) {
    if (!asset || isDecommissioned(asset)) return false;
    const d = D.daysUntil(asset.nextMaintenanceDate);
    return d !== null && d >= 0 && d <= days;
  }

  function getScopedEquipment() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.store.equipment.filter((e) => {
      if (state.facilityFilter !== 'ALL' && e.facility !== state.facilityFilter) return false;
      if (!q) return true;
      return [
        e.tag, e.name, e.category, e.facility, e.area,
        e.manufacturer, e.model, e.serialNumber, e.custodian
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }

  function getScopedFaults() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.store.faults.filter((f) => {
      const asset = assetById(f.equipmentId);
      if (state.facilityFilter !== 'ALL' && (!asset || asset.facility !== state.facilityFilter)) return false;
      if (!q) return true;
      return [
        f.id, f.category, f.description, f.reportedBy, f.correctiveAction,
        asset ? asset.tag : '', asset ? asset.name : ''
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }

  function getScopedHistory() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.store.history.filter((h) => {
      const asset = assetById(h.equipmentId);
      if (state.facilityFilter !== 'ALL' && (!asset || asset.facility !== state.facilityFilter)) return false;
      if (!q) return true;
      return [
        h.id, h.workOrder, h.ptwNumber, h.type, h.technician,
        h.partsUsed, h.summary, asset ? asset.tag : '', asset ? asset.name : ''
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }

  function persistAndRefresh() {
    D.saveStore(state.store);
    updateFacilityOptions();
    updateSidebarBadges();
    renderActiveView();
  }

  function updateFacilityOptions() {
    const known = new Set(D.FACILITIES);
    state.store.equipment.forEach((e) => { if (e.facility) known.add(e.facility); });
    const list = Array.from(known).sort();
    const sel = document.getElementById('global-facility-filter');
    if (!sel) return;
    const prev = state.facilityFilter;
    sel.innerHTML = `<option value="ALL">All Facilities</option>` +
      list.map((f) => `<option value="${UI.esc(f)}">${UI.esc(f)}</option>`).join('');
    sel.value = list.includes(prev) ? prev : 'ALL';
    state.facilityFilter = sel.value;
  }

  function updateSidebarBadges() {
    const eq = state.store.equipment.filter((e) => state.facilityFilter === 'ALL' || e.facility === state.facilityFilter);
    const eqIds = new Set(eq.map((e) => e.id));
    const overdueCount = eq.filter(isOverdue).length;
    const openFaults = state.store.faults.filter((f) => f.status !== 'Resolved' && eqIds.has(f.equipmentId)).length;

    const eqEl = document.getElementById('nav-count-equipment');
    const fltEl = document.getElementById('nav-count-faults');
    const ovdEl = document.getElementById('nav-count-overdue');

    if (eqEl) eqEl.textContent = eq.length;
    if (fltEl) {
      fltEl.textContent = openFaults;
      fltEl.classList.toggle('hidden', openFaults === 0);
    }
    if (ovdEl) {
      ovdEl.textContent = overdueCount;
      ovdEl.classList.toggle('hidden', overdueCount === 0);
    }
  }

  function updateSidebarClock() {
    const el = document.getElementById('sidebar-clock');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    state.activeView = viewName;
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.getElementById('page-title').textContent = VIEW_META[viewName].title;
    document.getElementById('page-subtitle').textContent = VIEW_META[viewName].subtitle;

    // Close mobile sidebar if open
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderActiveView() {
    switch (state.activeView) {
      case 'dashboard': renderDashboard(); break;
      case 'equipment': renderEquipment(); break;
      case 'faults': renderFaults(); break;
      case 'schedule': renderSchedule(); break;
      case 'history': renderHistory(); break;
      case 'reports': renderReports(); break;
    }
  }

  // ---------- 1. DASHBOARD VIEW ----------

  function renderDashboard() {
    const container = document.getElementById('view-dashboard');
    const eq = getScopedEquipment();
    const faults = getScopedFaults();
    const history = getScopedHistory();

    const activeAssets = eq.filter((e) => !isDecommissioned(e));
    const overdueList = activeAssets
      .filter(isOverdue)
      .sort((a, b) => D.daysUntil(a.nextMaintenanceDate) - D.daysUntil(b.nextMaintenanceDate));
    const due30Count = activeAssets.filter((e) => isDueWithin(e, 30)).length;
    const due7Count = activeAssets.filter((e) => isDueWithin(e, 7)).length;
    const compliancePct = activeAssets.length
      ? Math.round(((activeAssets.length - overdueList.length) / activeAssets.length) * 100)
      : 100;

    const openFaults = faults.filter((f) => f.status !== 'Resolved');
    const critFaults = openFaults.filter((f) => f.severity === 'Critical' || f.safetyImpact);

    const sixMonthsAgo = D.daysFromToday(-180);
    const recentSpend = history
      .filter((h) => h.date >= sixMonthsAgo)
      .reduce((acc, h) => acc + Number(h.cost || 0), 0);

    const statusCounts = {
      Operational: 0,
      'Under Maintenance': 0,
      'Fault / Restricted': 0,
      Standby: 0,
      Decommissioned: 0
    };
    eq.forEach((e) => { statusCounts[e.status] = (statusCounts[e.status] || 0) + 1; });

    const sevCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    openFaults.forEach((f) => { sevCounts[f.severity] = (sevCounts[f.severity] || 0) + 1; });

    const alertBanner = overdueList.length > 0 || critFaults.length > 0
      ? `
        <div class="alert-banner">
          <div class="alert-banner-left">
            <div class="alert-banner-icon">${UI.icon('alert')}</div>
            <div>
              <div class="alert-banner-title">Attention Required: ${overdueList.length} Overdue PM Task(s) &amp; ${critFaults.length} Critical / HSE Fault(s)</div>
              <div class="alert-banner-desc">Prioritize safety-critical assets under Permit-to-Work (PTW) to restore 100% regulatory maintenance compliance.</div>
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-sm btn-danger-outline" data-action="go-schedule-overdue">View Overdue</button>
            <button class="btn btn-sm btn-dark" data-action="go-reports-overdue">Audit Report</button>
          </div>
        </div>
      `
      : '';

    const overdueQueueHTML = overdueList.length === 0
      ? `<div class="empty-state" style="padding:28px 16px;">
          <div class="empty-state-icon" style="background:var(--emerald-soft); color:var(--emerald);">${UI.icon('check')}</div>
          <h3>Zero Overdue Maintenance</h3>
          <p>All active petroleum assets in this scope are within their scheduled PM interval.</p>
        </div>`
      : overdueList.slice(0, 6).map((a) => `
          <div class="queue-item">
            <div class="queue-main">
              <div class="queue-title-row">
                <span class="tag-pill">${UI.esc(a.tag)}</span>
                <button class="asset-link" data-action="open-asset" data-id="${a.id}">${UI.esc(a.name)}</button>
                ${UI.critBadge(a.criticality)}
              </div>
              <div class="queue-meta">${UI.esc(a.facility)} · ${UI.esc(a.area)} · Due ${UI.formatDate(a.nextMaintenanceDate)}</div>
            </div>
            <div class="queue-actions">
              ${UI.duePill(a.nextMaintenanceDate)}
              <button class="btn btn-xs btn-success" data-action="complete-pm" data-id="${a.id}">${UI.icon('check')} Complete</button>
              <button class="btn btn-xs btn-outline" data-action="reschedule" data-id="${a.id}">Set Date</button>
            </div>
          </div>
        `).join('');

    const recentFaultsHTML = openFaults.length === 0
      ? `<div class="empty-state" style="padding:28px 16px;">
          <div class="empty-state-icon" style="background:var(--emerald-soft); color:var(--emerald);">${UI.icon('shield')}</div>
          <h3>No Open Faults</h3>
          <p>All reported defects have been resolved.</p>
        </div>`
      : openFaults
          .sort((a, b) => {
            const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
            return (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || b.reportedDate.localeCompare(a.reportedDate);
          })
          .slice(0, 6)
          .map((f) => {
            const a = assetById(f.equipmentId);
            return `
              <div class="queue-item">
                <div class="queue-main">
                  <div class="queue-title-row">
                    <span class="tag-pill">${UI.esc(a ? a.tag : 'N/A')}</span>
                    <span class="font-semibold">${UI.esc(f.category)}</span>
                    ${f.safetyImpact ? `<span class="hazard-chip">${UI.icon('flame')} HSE</span>` : ''}
                  </div>
                  <div class="queue-meta">${UI.esc(f.description.slice(0, 92))}${f.description.length > 92 ? '…' : ''}</div>
                </div>
                <div class="queue-actions">
                  ${UI.severityPill(f.severity)}
                  <button class="btn btn-xs btn-outline" data-action="edit-fault" data-id="${f.id}">Manage</button>
                </div>
              </div>
            `;
          }).join('');

    const recentHistoryHTML = [...history]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .map((h) => {
        const a = assetById(h.equipmentId);
        return `
          <tr>
            <td class="mono">${UI.esc(h.workOrder || h.id)}</td>
            <td>
              <span class="tag-pill">${UI.esc(a ? a.tag : 'Deleted')}</span>
              <span class="text-secondary" style="margin-left:6px;">${UI.esc(a ? a.name : '')}</span>
            </td>
            <td>${UI.esc(h.type)}</td>
            <td class="tabular">${UI.formatDate(h.date)}</td>
            <td>${UI.esc(h.technician)}</td>
            <td class="tabular font-semibold">${UI.formatCurrency(h.cost)}</td>
          </tr>
        `;
      }).join('');

    container.innerHTML = `
      ${alertBanner}

      <div class="kpi-grid">
        <div class="kpi-card clickable" style="--kpi-accent:#0F172A; --kpi-bg:#EEF2F6;" data-nav="equipment">
          <div class="kpi-top">
            <span class="kpi-label">Registered Assets</span>
            <span class="kpi-icon">${UI.icon('layers')}</span>
          </div>
          <div class="kpi-value">${eq.length}</div>
          <div class="kpi-meta">${activeAssets.filter((e) => e.criticality === 'A').length} Critical (Tier A) assets</div>
        </div>

        <div class="kpi-card clickable" style="--kpi-accent:#DC2626; --kpi-bg:#FEF2F2;" data-action="go-schedule-overdue">
          <div class="kpi-top">
            <span class="kpi-label">Overdue PMs</span>
            <span class="kpi-icon">${UI.icon('clock')}</span>
          </div>
          <div class="kpi-value text-danger">${overdueList.length}</div>
          <div class="kpi-meta">${due7Count} additional due in next 7 days</div>
        </div>

        <div class="kpi-card clickable" style="--kpi-accent:#D97706; --kpi-bg:#FEF3C7;" data-nav="faults">
          <div class="kpi-top">
            <span class="kpi-label">Open Faults</span>
            <span class="kpi-icon">${UI.icon('alert')}</span>
          </div>
          <div class="kpi-value text-amber">${openFaults.length}</div>
          <div class="kpi-meta">${critFaults.length} critical or HSE-impacting</div>
        </div>

        <div class="kpi-card clickable" style="--kpi-accent:#059669; --kpi-bg:#ECFDF5;" data-nav="schedule">
          <div class="kpi-top">
            <span class="kpi-label">PM Compliance</span>
            <span class="kpi-icon">${UI.icon('shield')}</span>
          </div>
          <div class="kpi-value text-emerald">${compliancePct}%</div>
          <div class="kpi-meta">${due30Count} scheduled in next 30 days</div>
        </div>

        <div class="kpi-card clickable" style="--kpi-accent:#2563EB; --kpi-bg:#EFF6FF;" data-nav="history">
          <div class="kpi-top">
            <span class="kpi-label">6-Month Spend</span>
            <span class="kpi-icon">${UI.icon('dollar')}</span>
          </div>
          <div class="kpi-value">${UI.formatCurrency(recentSpend)}</div>
          <div class="kpi-meta">${history.filter((h) => h.date >= sixMonthsAgo).length} logged work orders</div>
        </div>
      </div>

      <div class="dashboard-grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Maintenance Activity (Last 6 Months)</h3>
              <p class="card-subtitle">Preventive, Inspection/NDT, and Corrective work orders executed</p>
            </div>
            <button class="btn btn-xs btn-outline" data-nav="reports">${UI.icon('report')} Full Report</button>
          </div>
          <div class="card-body">
            ${Charts.renderMonthlyBarChart(history)}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Asset Operational Status</h3>
              <p class="card-subtitle">Fleet readiness across selected facilities</p>
            </div>
          </div>
          <div class="card-body">
            ${Charts.renderDonut([
              { label: 'Operational', value: statusCounts['Operational'], color: '#059669' },
              { label: 'Under Maintenance', value: statusCounts['Under Maintenance'], color: '#2563EB' },
              { label: 'Fault / Restricted', value: statusCounts['Fault / Restricted'], color: '#DC2626' },
              { label: 'Standby', value: statusCounts['Standby'], color: '#64748B' },
              { label: 'Decommissioned', value: statusCounts['Decommissioned'], color: '#CBD5E1' }
            ], eq.length, 'Assets')}
          </div>
        </div>
      </div>

      <div class="dashboard-grid-equal">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Overdue Maintenance Watchlist</h3>
              <p class="card-subtitle">Immediate action required — sorted by oldest due date</p>
            </div>
            <button class="btn btn-xs btn-outline" data-action="go-schedule-overdue">View All (${overdueList.length})</button>
          </div>
          <div class="queue-list">${overdueQueueHTML}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Active Equipment Faults</h3>
              <p class="card-subtitle">Prioritized by severity and safety/environmental impact</p>
            </div>
            <button class="btn btn-xs btn-outline" data-nav="faults">Fault Log (${openFaults.length})</button>
          </div>
          <div class="queue-list">${recentFaultsHTML}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Open Fault Breakdown by Severity</h3>
            <p class="card-subtitle">Current unresolved defect backlog across active units</p>
          </div>
        </div>
        <div class="card-body">
          ${Charts.renderHorizontalBars([
            { label: 'Critical (Immediate Shutdown / HSE Risk)', value: sevCounts.Critical, color: '#DC2626' },
            { label: 'High (Urgent Repair Window)', value: sevCounts.High, color: '#D97706' },
            { label: 'Medium (Scheduled Next PM)', value: sevCounts.Medium, color: '#2563EB' },
            { label: 'Low (Minor / Monitor)', value: sevCounts.Low, color: '#64748B' }
          ])}
        </div>
      </div>

      <div class="card" style="margin-top:20px;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Maintenance Completions</h3>
            <p class="card-subtitle">Latest verified jobs logged into equipment history</p>
          </div>
          <button class="btn btn-xs btn-outline" data-nav="history">Open Full Ledger</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Work Order</th>
                <th>Equipment</th>
                <th>Maintenance Type</th>
                <th>Date</th>
                <th>Technician</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              ${recentHistoryHTML || '<tr><td colspan="6" class="text-muted" style="text-align:center; padding:24px;">No maintenance records logged yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    UI.bindTooltips(container);
  }

  // ---------- 2. EQUIPMENT REGISTRY VIEW ----------

  function renderEquipment() {
    const container = document.getElementById('view-equipment');
    let list = getScopedEquipment();

    if (state.eqCategoryFilter !== 'ALL') list = list.filter((e) => e.category === state.eqCategoryFilter);
    if (state.eqStatusFilter !== 'ALL') list = list.filter((e) => e.status === state.eqStatusFilter);
    if (state.eqCritFilter !== 'ALL') list = list.filter((e) => e.criticality === state.eqCritFilter);

    list.sort((a, b) => a.tag.localeCompare(b.tag));

    const contentHTML = list.length === 0
      ? `<div class="card"><div class="empty-state">
          <div class="empty-state-icon">${UI.icon('layers')}</div>
          <h3>No matching equipment found</h3>
          <p>Adjust filters or register a new petroleum asset to start tracking.</p>
          <button class="btn btn-primary" data-action="new-asset">${UI.icon('plus')} Register Equipment</button>
        </div></div>`
      : state.equipmentLayout === 'grid'
        ? `<div class="asset-cards-grid">${list.map(renderAssetCard).join('')}</div>`
        : `<div class="card"><div class="table-wrap"><table class="data-table">
            <thead>
              <tr>
                <th>Asset Tag</th>
                <th>Equipment &amp; Category</th>
                <th>Facility / Zone</th>
                <th>Criticality</th>
                <th>Status</th>
                <th>Next PM Date</th>
                <th>Compliance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((a) => {
                const openFlt = state.store.faults.filter((f) => f.equipmentId === a.id && f.status !== 'Resolved').length;
                return `
                  <tr class="${isOverdue(a) ? 'row-overdue' : ''}">
                    <td>
                      <span class="tag-pill">${UI.esc(a.tag)}</span>
                      ${openFlt > 0 ? `<div style="margin-top:4px;"><span class="hazard-chip">${openFlt} Open Fault${openFlt > 1 ? 's' : ''}</span></div>` : ''}
                    </td>
                    <td>
                      <div class="asset-cell">
                        <button class="asset-link" data-action="open-asset" data-id="${a.id}">${UI.esc(a.name)}</button>
                        <span class="text-muted" style="font-size:12px;">${UI.esc(a.category)} · ${UI.esc(a.manufacturer)} ${UI.esc(a.model)}</span>
                      </div>
                    </td>
                    <td>
                      <div style="font-weight:500;">${UI.esc(a.facility)}</div>
                      <div class="text-muted" style="font-size:11.5px;">${UI.esc(a.area)} · ${UI.esc(a.zoneClass.split(' — ')[0])}</div>
                    </td>
                    <td>${UI.critBadge(a.criticality)}</td>
                    <td>${UI.assetStatusPill(a.status)}</td>
                    <td class="tabular">
                      <div>${UI.formatDate(a.nextMaintenanceDate)}</div>
                      <div class="text-muted" style="font-size:11px;">Every ${a.pmIntervalDays}d</div>
                    </td>
                    <td>${isDecommissioned(a) ? '<span class="pill pill-slate">Retired</span>' : UI.duePill(a.nextMaintenanceDate)}</td>
                    <td>
                      <div class="inline-actions">
                        <button class="btn btn-xs btn-outline" data-action="open-asset" data-id="${a.id}" title="View details">${UI.icon('eye')}</button>
                        <button class="btn btn-xs btn-outline" data-action="log-fault" data-asset-id="${a.id}" title="Log fault">${UI.icon('alert')}</button>
                        <button class="btn btn-xs btn-success" data-action="complete-pm" data-id="${a.id}" title="Record maintenance">${UI.icon('wrench')}</button>
                        <button class="btn btn-xs btn-outline" data-action="edit-asset" data-id="${a.id}" title="Edit">${UI.icon('edit')}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table></div></div>`;

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <select class="filter-select" id="eq-filter-cat" aria-label="Filter by category">
            <option value="ALL">All Categories</option>
            ${D.CATEGORIES.map((c) => `<option value="${UI.esc(c)}" ${state.eqCategoryFilter === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
          </select>
          <select class="filter-select" id="eq-filter-status" aria-label="Filter by status">
            <option value="ALL">All Statuses</option>
            ${D.ASSET_STATUSES.map((s) => `<option value="${UI.esc(s)}" ${state.eqStatusFilter === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}
          </select>
          <select class="filter-select" id="eq-filter-crit" aria-label="Filter by criticality">
            <option value="ALL">All Criticality</option>
            <option value="A" ${state.eqCritFilter === 'A' ? 'selected' : ''}>Tier A — Critical</option>
            <option value="B" ${state.eqCritFilter === 'B' ? 'selected' : ''}>Tier B — Essential</option>
            <option value="C" ${state.eqCritFilter === 'C' ? 'selected' : ''}>Tier C — Auxiliary</option>
          </select>
          <span class="text-muted" style="font-size:12.5px;">Showing <strong>${list.length}</strong> asset(s)</span>
        </div>

        <div class="toolbar-group">
          <div class="segmented">
            <button class="seg-btn ${state.equipmentLayout === 'table' ? 'active' : ''}" data-eq-layout="table">${UI.icon('list')} Table</button>
            <button class="seg-btn ${state.equipmentLayout === 'grid' ? 'active' : ''}" data-eq-layout="grid">${UI.icon('grid')} Cards</button>
          </div>
          <button class="btn btn-sm btn-outline" data-action="export-assets-csv">${UI.icon('download')} CSV</button>
          <button class="btn btn-sm btn-primary" data-action="new-asset">${UI.icon('plus')} Register Equipment</button>
        </div>
      </div>

      ${contentHTML}
    `;

    document.getElementById('eq-filter-cat').addEventListener('change', (e) => { state.eqCategoryFilter = e.target.value; renderEquipment(); });
    document.getElementById('eq-filter-status').addEventListener('change', (e) => { state.eqStatusFilter = e.target.value; renderEquipment(); });
    document.getElementById('eq-filter-crit').addEventListener('change', (e) => { state.eqCritFilter = e.target.value; renderEquipment(); });
    container.querySelectorAll('[data-eq-layout]').forEach((btn) => {
      btn.addEventListener('click', () => { state.equipmentLayout = btn.getAttribute('data-eq-layout'); renderEquipment(); });
    });
  }

  function renderAssetCard(a) {
    const overdue = isOverdue(a);
    const openFlt = state.store.faults.filter((f) => f.equipmentId === a.id && f.status !== 'Resolved').length;
    return `
      <div class="asset-card ${overdue ? 'is-overdue' : ''}">
        <div class="asset-card-head">
          <div>
            <span class="tag-pill">${UI.esc(a.tag)}</span>
            ${UI.critBadge(a.criticality)}
          </div>
          ${UI.assetStatusPill(a.status)}
        </div>
        <div>
          <h4 class="asset-card-title">${UI.esc(a.name)}</h4>
          <div class="text-muted" style="font-size:12px;">${UI.esc(a.category)} · ${UI.esc(a.facility)}</div>
        </div>
        <div class="asset-specs">
          <div>
            <div class="asset-spec-label">Design Rating</div>
            <div class="asset-spec-val">${UI.esc(a.rating || '—')}</div>
          </div>
          <div>
            <div class="asset-spec-label">Hazard Zone</div>
            <div class="asset-spec-val">${UI.esc(a.zoneClass.split(' — ')[0])}</div>
          </div>
          <div>
            <div class="asset-spec-label">Next PM Due</div>
            <div class="asset-spec-val tabular">${UI.formatDate(a.nextMaintenanceDate)}</div>
          </div>
          <div>
            <div class="asset-spec-label">PM Status</div>
            <div style="margin-top:2px;">${isDecommissioned(a) ? '<span class="pill pill-slate">Retired</span>' : UI.duePill(a.nextMaintenanceDate)}</div>
          </div>
        </div>
        ${openFlt > 0 ? `<div><span class="hazard-chip">${UI.icon('alert')} ${openFlt} Active Fault${openFlt > 1 ? 's' : ''}</span></div>` : ''}
        <div class="asset-card-actions">
          <button class="btn btn-xs btn-outline" style="flex:1;" data-action="open-asset" data-id="${a.id}">${UI.icon('eye')} Details</button>
          <button class="btn btn-xs btn-outline" data-action="log-fault" data-asset-id="${a.id}">${UI.icon('alert')} Fault</button>
          <button class="btn btn-xs btn-success" data-action="complete-pm" data-id="${a.id}">${UI.icon('check')} PM Done</button>
        </div>
      </div>
    `;
  }

  // ---------- 3. FAULT LOG VIEW ----------

  function renderFaults() {
    const container = document.getElementById('view-faults');
    let list = getScopedFaults();

    const activeCount = list.filter((f) => f.status !== 'Resolved').length;
    const critCount = list.filter((f) => f.status !== 'Resolved' && f.severity === 'Critical').length;
    const hseCount = list.filter((f) => f.status !== 'Resolved' && f.safetyImpact).length;
    const resolvedCount = list.filter((f) => f.status === 'Resolved').length;

    if (state.faultStatusFilter === 'ACTIVE') {
      list = list.filter((f) => f.status !== 'Resolved');
    } else if (state.faultStatusFilter !== 'ALL') {
      list = list.filter((f) => f.status === state.faultStatusFilter);
    }
    if (state.faultSeverityFilter !== 'ALL') {
      list = list.filter((f) => f.severity === state.faultSeverityFilter);
    }

    const sevRank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    list.sort((a, b) => {
      if ((a.status === 'Resolved') !== (b.status === 'Resolved')) return a.status === 'Resolved' ? 1 : -1;
      return (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9) || b.reportedDate.localeCompare(a.reportedDate);
    });

    const rowsHTML = list.map((f) => {
      const a = assetById(f.equipmentId);
      return `
        <tr class="${f.status !== 'Resolved' && f.severity === 'Critical' ? 'row-overdue' : ''}">
          <td>
            <div class="mono font-semibold">${UI.esc(f.id)}</div>
            <div class="text-muted tabular" style="font-size:11.5px;">${UI.formatDate(f.reportedDate)}</div>
          </td>
          <td>
            ${a ? `<span class="tag-pill">${UI.esc(a.tag)}</span>
              <div><button class="asset-link" style="margin-top:3px;" data-action="open-asset" data-id="${a.id}">${UI.esc(a.name)}</button></div>`
              : '<span class="text-muted">Deleted Asset</span>'}
          </td>
          <td>
            <div class="font-semibold">${UI.esc(f.category)}</div>
            <div class="text-secondary" style="font-size:12px; max-width:340px;">${UI.esc(f.description)}</div>
            ${f.safetyImpact ? `<div style="margin-top:4px;"><span class="hazard-chip">${UI.icon('flame')} Safety / HSE Impact</span></div>` : ''}
          </td>
          <td>${UI.severityPill(f.severity)}</td>
          <td>${UI.faultStatusPill(f.status)}</td>
          <td>
            <div style="font-size:12.5px;">${UI.esc(f.reportedBy)}</div>
            ${f.resolvedDate ? `<div class="text-emerald" style="font-size:11.5px;">Closed ${UI.formatDate(f.resolvedDate)}</div>` : ''}
          </td>
          <td>
            <div class="inline-actions">
              ${f.status !== 'Resolved'
                ? `<button class="btn btn-xs btn-success" data-action="resolve-fault" data-id="${f.id}">${UI.icon('check')} Resolve</button>`
                : ''}
              <button class="btn btn-xs btn-outline" data-action="edit-fault" data-id="${f.id}">${UI.icon('edit')}</button>
              <button class="btn btn-xs btn-danger-outline" data-action="delete-fault" data-id="${f.id}">${UI.icon('trash')}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));">
        <div class="kpi-card" style="--kpi-accent:#D97706; --kpi-bg:#FEF3C7;">
          <div class="kpi-label">Active Faults</div>
          <div class="kpi-value text-amber">${activeCount}</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#DC2626; --kpi-bg:#FEF2F2;">
          <div class="kpi-label">Critical Severity</div>
          <div class="kpi-value text-danger">${critCount}</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#991B1B; --kpi-bg:#FEE2E2;">
          <div class="kpi-label">HSE / Safety Flagged</div>
          <div class="kpi-value">${hseCount}</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#059669; --kpi-bg:#ECFDF5;">
          <div class="kpi-label">Resolved Faults</div>
          <div class="kpi-value text-emerald">${resolvedCount}</div>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <div class="segmented">
            <button class="seg-btn ${state.faultStatusFilter === 'ACTIVE' ? 'active' : ''}" data-flt-status="ACTIVE">Active (${activeCount})</button>
            <button class="seg-btn ${state.faultStatusFilter === 'Resolved' ? 'active' : ''}" data-flt-status="Resolved">Resolved (${resolvedCount})</button>
            <button class="seg-btn ${state.faultStatusFilter === 'ALL' ? 'active' : ''}" data-flt-status="ALL">All</button>
          </div>
          <select class="filter-select" id="flt-filter-sev">
            <option value="ALL">All Severities</option>
            ${D.FAULT_SEVERITIES.map((s) => `<option value="${s}" ${state.faultSeverityFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>

        <div class="toolbar-group">
          <button class="btn btn-sm btn-outline" data-action="export-faults-csv">${UI.icon('download')} CSV</button>
          <button class="btn btn-sm btn-primary" data-action="log-fault">${UI.icon('plus')} Record Equipment Fault</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Fault ID / Date</th>
                <th>Equipment</th>
                <th>Defect &amp; HSE Classification</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Reported By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML || `<tr><td colspan="7"><div class="empty-state"><h3>No faults match the selected filter</h3><p>Click "Record Equipment Fault" to log a new issue.</p></div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-flt-status]').forEach((btn) => {
      btn.addEventListener('click', () => { state.faultStatusFilter = btn.getAttribute('data-flt-status'); renderFaults(); });
    });
    document.getElementById('flt-filter-sev').addEventListener('change', (e) => {
      state.faultSeverityFilter = e.target.value;
      renderFaults();
    });
  }

  // ---------- 4. SCHEDULE & OVERDUE VIEW ----------

  function renderSchedule() {
    const container = document.getElementById('view-schedule');
    const active = getScopedEquipment().filter((e) => !isDecommissioned(e));

    const overdue = active.filter(isOverdue).sort((a, b) => D.daysUntil(a.nextMaintenanceDate) - D.daysUntil(b.nextMaintenanceDate));
    const due30 = active.filter((e) => isDueWithin(e, 30)).sort((a, b) => D.daysUntil(a.nextMaintenanceDate) - D.daysUntil(b.nextMaintenanceDate));
    const allSorted = [...active].sort((a, b) => (a.nextMaintenanceDate || '9999').localeCompare(b.nextMaintenanceDate || '9999'));

    let tabBody = '';
    if (state.scheduleTab === 'calendar') {
      tabBody = renderCalendarHTML(active);
    } else {
      const rowsSource = state.scheduleTab === 'overdue' ? overdue : state.scheduleTab === 'upcoming' ? due30 : allSorted;
      tabBody = `
        <div class="card">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Facility / Area</th>
                  <th>Criticality</th>
                  <th>Interval</th>
                  <th>Last Completed</th>
                  <th>Next PM Date</th>
                  <th>Schedule Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rowsSource.length === 0
                  ? `<tr><td colspan="8"><div class="empty-state">
                      <div class="empty-state-icon" style="background:var(--emerald-soft); color:var(--emerald);">${UI.icon('check')}</div>
                      <h3>${state.scheduleTab === 'overdue' ? 'No Overdue Maintenance!' : 'No scheduled items in this window'}</h3>
                      <p>All equipment in this tab is up to date.</p>
                    </div></td></tr>`
                  : rowsSource.map((a) => `
                    <tr class="${isOverdue(a) ? 'row-overdue' : ''}">
                      <td>
                        <span class="tag-pill">${UI.esc(a.tag)}</span>
                        <div><button class="asset-link" style="margin-top:3px;" data-action="open-asset" data-id="${a.id}">${UI.esc(a.name)}</button></div>
                      </td>
                      <td>
                        <div>${UI.esc(a.facility)}</div>
                        <div class="text-muted" style="font-size:11.5px;">${UI.esc(a.area)}</div>
                      </td>
                      <td>${UI.critBadge(a.criticality)}</td>
                      <td class="tabular">${a.pmIntervalDays} days</td>
                      <td class="tabular">${UI.formatDate(a.lastMaintenanceDate)}</td>
                      <td class="tabular font-semibold">${UI.formatDate(a.nextMaintenanceDate)}</td>
                      <td>${UI.duePill(a.nextMaintenanceDate)}</td>
                      <td>
                        <div class="inline-actions">
                          <button class="btn btn-xs btn-success" data-action="complete-pm" data-id="${a.id}">${UI.icon('check')} Complete</button>
                          <button class="btn btn-xs btn-outline" data-action="reschedule" data-id="${a.id}">${UI.icon('calendar')} Set Date</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="segmented">
            <button class="seg-btn ${state.scheduleTab === 'overdue' ? 'active' : ''}" data-sch-tab="overdue">
              ${UI.icon('alert')} Overdue (${overdue.length})
            </button>
            <button class="seg-btn ${state.scheduleTab === 'upcoming' ? 'active' : ''}" data-sch-tab="upcoming">
              ${UI.icon('clock')} Due Next 30d (${due30.length})
            </button>
            <button class="seg-btn ${state.scheduleTab === 'all' ? 'active' : ''}" data-sch-tab="all">
              ${UI.icon('list')} All PM Dates (${allSorted.length})
            </button>
            <button class="seg-btn ${state.scheduleTab === 'calendar' ? 'active' : ''}" data-sch-tab="calendar">
              ${UI.icon('calendar')} Calendar
            </button>
          </div>
        </div>

        <div class="toolbar-group">
          <button class="btn btn-sm btn-primary" data-action="log-maintenance">${UI.icon('wrench')} Record Completed Maintenance</button>
        </div>
      </div>

      ${tabBody}
    `;

    container.querySelectorAll('[data-sch-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { state.scheduleTab = btn.getAttribute('data-sch-tab'); renderSchedule(); });
    });
    const prevBtn = container.querySelector('[data-cal-nav="prev"]');
    const nextBtn = container.querySelector('[data-cal-nav="next"]');
    const todayBtn = container.querySelector('[data-cal-nav="today"]');
    if (prevBtn) prevBtn.addEventListener('click', () => {
      state.calendarDate = new Date(state.calendarDate.getFullYear(), state.calendarDate.getMonth() - 1, 1);
      renderSchedule();
    });
    if (nextBtn) nextBtn.addEventListener('click', () => {
      state.calendarDate = new Date(state.calendarDate.getFullYear(), state.calendarDate.getMonth() + 1, 1);
      renderSchedule();
    });
    if (todayBtn) todayBtn.addEventListener('click', () => {
      state.calendarDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      renderSchedule();
    });
  }

  function renderCalendarHTML(activeAssets) {
    const year = state.calendarDate.getFullYear();
    const month = state.calendarDate.getMonth();
    const monthTitle = state.calendarDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayISO = D.toISODate(new Date());

    const byDate = {};
    activeAssets.forEach((a) => {
      if (!a.nextMaintenanceDate) return;
      if (!byDate[a.nextMaintenanceDate]) byDate[a.nextMaintenanceDate] = [];
      byDate[a.nextMaintenanceDate].push({ kind: 'due', asset: a });
    });
    getScopedHistory().forEach((h) => {
      if (!h.date) return;
      const a = assetById(h.equipmentId);
      if (!a) return;
      if (!byDate[h.date]) byDate[h.date] = [];
      byDate[h.date].push({ kind: 'done', asset: a, record: h });
    });

    const cells = [];
    const totalSlots = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    for (let i = 0; i < totalSlots; i++) {
      const cellDate = new Date(year, month, 1 - firstDay + i, 12, 0, 0);
      const iso = D.toISODate(cellDate);
      const inMonth = cellDate.getMonth() === month;
      const events = byDate[iso] || [];
      const eventButtons = events.slice(0, 3).map((ev) => {
        if (ev.kind === 'done') {
          return `<button class="cal-event cal-event-done" data-action="open-asset" data-id="${ev.asset.id}" title="Completed: ${UI.esc(ev.asset.name)}">✓ ${UI.esc(ev.asset.tag)}</button>`;
        }
        const delta = D.daysUntil(iso);
        const cls = delta < 0 ? 'cal-event-overdue' : delta <= 7 ? 'cal-event-due' : 'cal-event-ok';
        return `<button class="cal-event ${cls}" data-action="reschedule" data-id="${ev.asset.id}" title="PM Due: ${UI.esc(ev.asset.name)}">${UI.esc(ev.asset.tag)} PM</button>`;
      }).join('');
      const more = events.length > 3 ? `<div class="text-muted" style="font-size:10px; padding-left:4px;">+${events.length - 3} more</div>` : '';

      cells.push(`
        <div class="calendar-cell ${inMonth ? '' : 'other-month'} ${iso === todayISO ? 'is-today' : ''}">
          <div class="calendar-day-num"><span>${cellDate.getDate()}</span></div>
          ${eventButtons}
          ${more}
        </div>
      `);
    }

    return `
      <div class="card">
        <div class="calendar-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn btn-xs btn-outline" data-cal-nav="prev">${UI.icon('chevronLeft')}</button>
            <h3 style="margin:0; min-width:150px; text-align:center; font-size:15px;">${monthTitle}</h3>
            <button class="btn btn-xs btn-outline" data-cal-nav="next">${UI.icon('chevronRight')}</button>
            <button class="btn btn-xs btn-ghost" data-cal-nav="today">Today</button>
          </div>
          <div style="display:flex; gap:10px; font-size:11.5px; color:var(--text-secondary); flex-wrap:wrap;">
            <span><span class="cal-event cal-event-overdue" style="width:auto; display:inline-block;">Overdue</span></span>
            <span><span class="cal-event cal-event-due" style="width:auto; display:inline-block;">Due ≤7d</span></span>
            <span><span class="cal-event cal-event-ok" style="width:auto; display:inline-block;">Scheduled</span></span>
            <span><span class="cal-event cal-event-done" style="width:auto; display:inline-block;">Completed</span></span>
          </div>
        </div>
        <div class="calendar-grid">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="calendar-dow">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>
    `;
  }

  // ---------- 5. MAINTENANCE HISTORY VIEW ----------

  function renderHistory() {
    const container = document.getElementById('view-history');
    let list = getScopedHistory();

    if (state.historyTypeFilter !== 'ALL') {
      list = list.filter((h) => h.type === state.historyTypeFilter);
    }
    if (state.historyRangeFilter !== 'ALL') {
      const cutoff = D.daysFromToday(-Number(state.historyRangeFilter));
      list = list.filter((h) => h.date >= cutoff);
    }
    list.sort((a, b) => b.date.localeCompare(a.date));

    const totalCost = list.reduce((acc, h) => acc + Number(h.cost || 0), 0);
    const totalDowntime = list.reduce((acc, h) => acc + Number(h.downtimeHours || 0), 0);

    const rowsHTML = list.map((h) => {
      const a = assetById(h.equipmentId);
      return `
        <tr>
          <td class="tabular">
            <div class="font-semibold">${UI.formatDate(h.date)}</div>
            <div class="mono text-muted" style="font-size:11px;">${UI.esc(h.workOrder || h.id)}</div>
          </td>
          <td>
            ${a ? `<span class="tag-pill">${UI.esc(a.tag)}</span>
              <div><button class="asset-link" style="margin-top:3px;" data-action="open-asset" data-id="${a.id}">${UI.esc(a.name)}</button></div>`
              : '<span class="text-muted">Deleted Asset</span>'}
          </td>
          <td>
            <span class="pill ${h.type === 'Corrective (CM)' ? 'pill-amber' : h.type === 'Statutory Inspection' ? 'pill-blue' : 'pill-emerald'}">${UI.esc(h.type)}</span>
            ${h.ptwNumber ? `<div class="mono text-muted" style="font-size:11px; margin-top:3px;">${UI.esc(h.ptwNumber)}</div>` : ''}
          </td>
          <td style="max-width:300px;">
            <div>${UI.esc(h.summary)}</div>
            ${h.partsUsed ? `<div class="text-muted" style="font-size:11.5px; margin-top:2px;">Parts: ${UI.esc(h.partsUsed)}</div>` : ''}
          </td>
          <td>${UI.esc(h.technician)}</td>
          <td class="tabular">${Number(h.downtimeHours || 0).toFixed(1)} h</td>
          <td class="tabular font-semibold">${UI.formatCurrency(h.cost)}</td>
          <td>
            <div class="inline-actions">
              <button class="btn btn-xs btn-danger-outline" data-action="delete-history" data-id="${h.id}" title="Delete record">${UI.icon('trash')}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));">
        <div class="kpi-card" style="--kpi-accent:#0F172A; --kpi-bg:#EEF2F6;">
          <div class="kpi-label">Logged Jobs</div>
          <div class="kpi-value">${list.length}</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#2563EB; --kpi-bg:#EFF6FF;">
          <div class="kpi-label">Total Maintenance Cost</div>
          <div class="kpi-value">${UI.formatCurrency(totalCost)}</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#D97706; --kpi-bg:#FEF3C7;">
          <div class="kpi-label">Cumulative Downtime</div>
          <div class="kpi-value">${totalDowntime.toFixed(1)} h</div>
        </div>
        <div class="kpi-card" style="--kpi-accent:#059669; --kpi-bg:#ECFDF5;">
          <div class="kpi-label">Avg Cost / Work Order</div>
          <div class="kpi-value">${UI.formatCurrency(list.length ? totalCost / list.length : 0)}</div>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <select class="filter-select" id="hist-filter-type">
            <option value="ALL">All Maintenance Types</option>
            ${D.MAINTENANCE_TYPES.map((t) => `<option value="${UI.esc(t)}" ${state.historyTypeFilter === t ? 'selected' : ''}>${UI.esc(t)}</option>`).join('')}
          </select>
          <select class="filter-select" id="hist-filter-range">
            <option value="ALL" ${state.historyRangeFilter === 'ALL' ? 'selected' : ''}>All Time</option>
            <option value="30" ${state.historyRangeFilter === '30' ? 'selected' : ''}>Last 30 Days</option>
            <option value="90" ${state.historyRangeFilter === '90' ? 'selected' : ''}>Last 90 Days</option>
            <option value="180" ${state.historyRangeFilter === '180' ? 'selected' : ''}>Last 6 Months</option>
          </select>
        </div>

        <div class="toolbar-group">
          <button class="btn btn-sm btn-outline" data-action="export-history-csv">${UI.icon('download')} CSV</button>
          <button class="btn btn-sm btn-primary" data-action="log-maintenance">${UI.icon('plus')} Log Maintenance Work</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date / WO#</th>
                <th>Equipment</th>
                <th>Type / PTW#</th>
                <th>Work Summary &amp; Parts</th>
                <th>Technician</th>
                <th>Downtime</th>
                <th>Cost</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML || '<tr><td colspan="8"><div class="empty-state"><h3>No maintenance records found</h3><p>Log completed preventive or corrective maintenance to build the audit trail.</p></div></td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('hist-filter-type').addEventListener('change', (e) => { state.historyTypeFilter = e.target.value; renderHistory(); });
    document.getElementById('hist-filter-range').addEventListener('change', (e) => { state.historyRangeFilter = e.target.value; renderHistory(); });
  }

  // ---------- 6. REPORTS & AUDITS VIEW ----------

  function getReportDataset() {
    const assets = state.store.equipment.filter((e) => {
      if (state.reportFacility !== 'ALL' && e.facility !== state.reportFacility) return false;
      if (state.reportCategory !== 'ALL' && e.category !== state.reportCategory) return false;
      if (state.reportCriticality !== 'ALL' && e.criticality !== state.reportCriticality) return false;
      return true;
    });
    const ids = new Set(assets.map((a) => a.id));
    const faults = state.store.faults.filter((f) =>
      ids.has(f.equipmentId) &&
      (!state.reportFrom || f.reportedDate >= state.reportFrom) &&
      (!state.reportTo || f.reportedDate <= state.reportTo)
    );
    const history = state.store.history.filter((h) =>
      ids.has(h.equipmentId) &&
      (!state.reportFrom || h.date >= state.reportFrom) &&
      (!state.reportTo || h.date <= state.reportTo)
    );
    return { assets, faults, history };
  }

  function renderReports() {
    const container = document.getElementById('view-reports');
    const knownFacilities = Array.from(new Set([...D.FACILITIES, ...state.store.equipment.map((e) => e.facility)])).sort();
    const { assets, faults, history } = getReportDataset();

    const activeAssets = assets.filter((a) => !isDecommissioned(a));
    const overdue = activeAssets.filter(isOverdue).sort((a, b) => D.daysUntil(a.nextMaintenanceDate) - D.daysUntil(b.nextMaintenanceDate));
    const openFaults = faults.filter((f) => f.status !== 'Resolved');
    const compliance = activeAssets.length ? Math.round(((activeAssets.length - overdue.length) / activeAssets.length) * 100) : 100;
    const totalSpend = history.reduce((sum, h) => sum + Number(h.cost || 0), 0);
    const totalDowntime = history.reduce((sum, h) => sum + Number(h.downtimeHours || 0), 0);

    const reportTitles = {
      executive: 'Executive Maintenance & Reliability Summary',
      overdue: 'Overdue Preventive Maintenance & Compliance Audit',
      faults: 'Equipment Fault & Defect Failure Analysis',
      assets: 'Master Petroleum Equipment Asset Register',
      history: 'Maintenance Work Order History & Cost Ledger'
    };

    const refId = `RPT-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-${state.reportType.slice(0, 3).toUpperCase()}`;

    let reportBodyHTML = '';

    if (state.reportType === 'executive') {
      const spendByType = {};
      history.forEach((h) => { spendByType[h.type] = (spendByType[h.type] || 0) + Number(h.cost || 0); });
      const topFaulty = assets
        .map((a) => ({ asset: a, count: faults.filter((f) => f.equipmentId === a.id).length }))
        .filter((x) => x.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      reportBodyHTML = `
        <div class="report-kpi-strip">
          <div class="report-kpi"><div class="report-kpi-label">Assets in Scope</div><div class="report-kpi-value">${assets.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">PM Compliance</div><div class="report-kpi-value">${compliance}%</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Overdue PMs</div><div class="report-kpi-value text-danger">${overdue.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Open Faults</div><div class="report-kpi-value text-amber">${openFaults.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Period Cost</div><div class="report-kpi-value">${UI.formatCurrency(totalSpend)}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Total Downtime</div><div class="report-kpi-value">${totalDowntime.toFixed(1)} h</div></div>
        </div>

        <div class="report-section">
          <h4 class="report-section-title">1. Overdue Safety &amp; Critical Maintenance Items (${overdue.length})</h4>
          ${overdue.length === 0
            ? '<p class="text-emerald font-semibold">All active assets are compliant with their maintenance schedule.</p>'
            : `<table class="data-table"><thead><tr><th>Tag</th><th>Equipment</th><th>Facility</th><th>Criticality</th><th>Due Date</th><th>Overdue By</th></tr></thead>
                <tbody>${overdue.map((a) => `<tr><td class="mono font-semibold">${UI.esc(a.tag)}</td><td>${UI.esc(a.name)}</td><td>${UI.esc(a.facility)}</td><td>${UI.critBadge(a.criticality)}</td><td class="tabular">${UI.formatDate(a.nextMaintenanceDate)}</td><td>${UI.duePill(a.nextMaintenanceDate)}</td></tr>`).join('')}</tbody></table>`}
        </div>

        <div class="report-section">
          <h4 class="report-section-title">2. Maintenance Expenditure by Type</h4>
          ${Object.keys(spendByType).length === 0
            ? '<p class="text-muted">No maintenance cost records within the selected period.</p>'
            : Charts.renderHorizontalBars(Object.entries(spendByType).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({
                label: k,
                value: v,
                displayValue: UI.formatCurrency(v),
                color: k === 'Corrective (CM)' ? '#D97706' : k === 'Turnaround / Overhaul' ? '#0F172A' : '#059669'
              })))}
        </div>

        <div class="report-section">
          <h4 class="report-section-title">3. Assets Requiring Reliability Attention (Fault Frequency)</h4>
          ${topFaulty.length === 0
            ? '<p class="text-muted">Zero faults logged within the selected period.</p>'
            : `<table class="data-table"><thead><tr><th>Tag</th><th>Asset Name</th><th>Facility</th><th>Fault Count</th><th>Status</th></tr></thead>
                <tbody>${topFaulty.map((x) => `<tr><td class="mono font-semibold">${UI.esc(x.asset.tag)}</td><td>${UI.esc(x.asset.name)}</td><td>${UI.esc(x.asset.facility)}</td><td class="tabular font-bold">${x.count}</td><td>${UI.assetStatusPill(x.asset.status)}</td></tr>`).join('')}</tbody></table>`}
        </div>
      `;
    } else if (state.reportType === 'overdue') {
      reportBodyHTML = `
        <div class="report-kpi-strip">
          <div class="report-kpi"><div class="report-kpi-label">Active Assets</div><div class="report-kpi-value">${activeAssets.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Overdue Count</div><div class="report-kpi-value text-danger">${overdue.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Tier A Overdue</div><div class="report-kpi-value text-danger">${overdue.filter((a) => a.criticality === 'A').length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Compliance Rate</div><div class="report-kpi-value">${compliance}%</div></div>
        </div>
        <div class="report-section">
          <h4 class="report-section-title">Overdue Asset Compliance Schedule</h4>
          ${overdue.length === 0
            ? '<p class="text-emerald font-semibold">Zero overdue assets found in this scope.</p>'
            : `<table class="data-table"><thead><tr><th>Tag</th><th>Equipment</th><th>Facility / Area</th><th>Tier</th><th>Interval</th><th>Last Done</th><th>Due Date</th><th>Overdue</th><th>Custodian</th></tr></thead>
              <tbody>${overdue.map((a) => `<tr>
                <td class="mono font-semibold">${UI.esc(a.tag)}</td>
                <td>${UI.esc(a.name)}</td>
                <td>${UI.esc(a.facility)}<br><span class="text-muted">${UI.esc(a.area)}</span></td>
                <td>${UI.critBadge(a.criticality)}</td>
                <td class="tabular">${a.pmIntervalDays}d</td>
                <td class="tabular">${UI.formatDate(a.lastMaintenanceDate)}</td>
                <td class="tabular font-semibold">${UI.formatDate(a.nextMaintenanceDate)}</td>
                <td>${UI.duePill(a.nextMaintenanceDate)}</td>
                <td>${UI.esc(a.custodian || '—')}</td>
              </tr>`).join('')}</tbody></table>`}
        </div>
      `;
    } else if (state.reportType === 'faults') {
      reportBodyHTML = `
        <div class="report-kpi-strip">
          <div class="report-kpi"><div class="report-kpi-label">Total Faults</div><div class="report-kpi-value">${faults.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Open / Active</div><div class="report-kpi-value text-amber">${openFaults.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Critical</div><div class="report-kpi-value text-danger">${faults.filter((f) => f.severity === 'Critical').length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">HSE Flagged</div><div class="report-kpi-value">${faults.filter((f) => f.safetyImpact).length}</div></div>
        </div>
        <div class="report-section">
          <h4 class="report-section-title">Fault Register (${UI.formatDate(state.reportFrom)} – ${UI.formatDate(state.reportTo)})</h4>
          <table class="data-table"><thead><tr><th>ID</th><th>Date</th><th>Tag</th><th>Category</th><th>Severity</th><th>HSE</th><th>Status</th><th>Description / Action</th></tr></thead>
          <tbody>
            ${faults.length === 0
              ? '<tr><td colspan="8" class="text-muted" style="text-align:center;">No faults recorded in this period.</td></tr>'
              : faults.map((f) => {
                  const a = assetById(f.equipmentId);
                  return `<tr>
                    <td class="mono">${UI.esc(f.id)}</td>
                    <td class="tabular">${UI.formatDate(f.reportedDate)}</td>
                    <td class="mono font-semibold">${UI.esc(a ? a.tag : 'N/A')}</td>
                    <td>${UI.esc(f.category)}</td>
                    <td>${UI.severityPill(f.severity)}</td>
                    <td>${f.safetyImpact ? '<span class="hazard-chip">YES</span>' : 'No'}</td>
                    <td>${UI.faultStatusPill(f.status)}</td>
                    <td>${UI.esc(f.description)}${f.correctiveAction ? `<br><span class="text-muted"><strong>Action:</strong> ${UI.esc(f.correctiveAction)}</span>` : ''}</td>
                  </tr>`;
                }).join('')}
          </tbody></table>
        </div>
      `;
    } else if (state.reportType === 'assets') {
      reportBodyHTML = `
        <div class="report-kpi-strip">
          <div class="report-kpi"><div class="report-kpi-label">Total Registered</div><div class="report-kpi-value">${assets.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Operational</div><div class="report-kpi-value text-emerald">${assets.filter((a) => a.status === 'Operational').length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Tier A Critical</div><div class="report-kpi-value">${assets.filter((a) => a.criticality === 'A').length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Zone 0 / Zone 1</div><div class="report-kpi-value">${assets.filter((a) => /Zone [01]/.test(a.zoneClass)).length}</div></div>
        </div>
        <div class="report-section">
          <h4 class="report-section-title">Master Asset Inventory</h4>
          <table class="data-table"><thead><tr><th>Tag</th><th>Name</th><th>Category</th><th>Facility</th><th>Zone Class</th><th>Rating</th><th>Tier</th><th>Status</th><th>Next PM</th></tr></thead>
          <tbody>
            ${assets.map((a) => `<tr>
              <td class="mono font-semibold">${UI.esc(a.tag)}</td>
              <td>${UI.esc(a.name)}<br><span class="text-muted">${UI.esc(a.manufacturer)} ${UI.esc(a.model)}</span></td>
              <td>${UI.esc(a.category)}</td>
              <td>${UI.esc(a.facility)}</td>
              <td>${UI.esc(a.zoneClass.split(' — ')[0])}</td>
              <td>${UI.esc(a.rating || '—')}</td>
              <td>${UI.critBadge(a.criticality)}</td>
              <td>${UI.assetStatusPill(a.status)}</td>
              <td class="tabular">${UI.formatDate(a.nextMaintenanceDate)}</td>
            </tr>`).join('')}
          </tbody></table>
        </div>
      `;
    } else if (state.reportType === 'history') {
      const sortedHist = [...history].sort((a, b) => b.date.localeCompare(a.date));
      reportBodyHTML = `
        <div class="report-kpi-strip">
          <div class="report-kpi"><div class="report-kpi-label">Work Orders</div><div class="report-kpi-value">${sortedHist.length}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Total Cost</div><div class="report-kpi-value">${UI.formatCurrency(totalSpend)}</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Total Downtime</div><div class="report-kpi-value">${totalDowntime.toFixed(1)} h</div></div>
          <div class="report-kpi"><div class="report-kpi-label">Avg / WO</div><div class="report-kpi-value">${UI.formatCurrency(sortedHist.length ? totalSpend / sortedHist.length : 0)}</div></div>
        </div>
        <div class="report-section">
          <h4 class="report-section-title">Completed Maintenance Work Ledger</h4>
          <table class="data-table"><thead><tr><th>Date</th><th>WO# / PTW#</th><th>Tag</th><th>Type</th><th>Technician</th><th>Downtime</th><th>Cost</th><th>Summary</th></tr></thead>
          <tbody>
            ${sortedHist.length === 0
              ? '<tr><td colspan="8" class="text-muted" style="text-align:center;">No maintenance records in this period.</td></tr>'
              : sortedHist.map((h) => {
                  const a = assetById(h.equipmentId);
                  return `<tr>
                    <td class="tabular">${UI.formatDate(h.date)}</td>
                    <td class="mono">${UI.esc(h.workOrder || h.id)}${h.ptwNumber ? `<br><span class="text-muted">${UI.esc(h.ptwNumber)}</span>` : ''}</td>
                    <td class="mono font-semibold">${UI.esc(a ? a.tag : 'N/A')}</td>
                    <td>${UI.esc(h.type)}</td>
                    <td>${UI.esc(h.technician)}</td>
                    <td class="tabular">${Number(h.downtimeHours || 0).toFixed(1)} h</td>
                    <td class="tabular font-semibold">${UI.formatCurrency(h.cost)}</td>
                    <td>${UI.esc(h.summary)}</td>
                  </tr>`;
                }).join('')}
          </tbody></table>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="report-controls no-print">
        <div class="report-controls-grid">
          <div class="form-field">
            <label class="form-label">Report Template</label>
            <select class="form-select" id="rpt-type">
              <option value="executive" ${state.reportType === 'executive' ? 'selected' : ''}>Executive Summary</option>
              <option value="overdue" ${state.reportType === 'overdue' ? 'selected' : ''}>Overdue PM Compliance Audit</option>
              <option value="faults" ${state.reportType === 'faults' ? 'selected' : ''}>Fault &amp; Failure Analysis</option>
              <option value="assets" ${state.reportType === 'assets' ? 'selected' : ''}>Equipment Asset Register</option>
              <option value="history" ${state.reportType === 'history' ? 'selected' : ''}>Maintenance History &amp; Cost</option>
            </select>
          </div>

          <div class="form-field">
            <label class="form-label">Facility Scope</label>
            <select class="form-select" id="rpt-facility">
              <option value="ALL">All Facilities</option>
              ${knownFacilities.map((f) => `<option value="${UI.esc(f)}" ${state.reportFacility === f ? 'selected' : ''}>${UI.esc(f)}</option>`).join('')}
            </select>
          </div>

          <div class="form-field">
            <label class="form-label">Equipment Category</label>
            <select class="form-select" id="rpt-cat">
              <option value="ALL">All Categories</option>
              ${D.CATEGORIES.map((c) => `<option value="${UI.esc(c)}" ${state.reportCategory === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
            </select>
          </div>

          <div class="form-field">
            <label class="form-label">Criticality</label>
            <select class="form-select" id="rpt-crit">
              <option value="ALL">All Tiers</option>
              <option value="A" ${state.reportCriticality === 'A' ? 'selected' : ''}>Tier A — Critical</option>
              <option value="B" ${state.reportCriticality === 'B' ? 'selected' : ''}>Tier B — Essential</option>
              <option value="C" ${state.reportCriticality === 'C' ? 'selected' : ''}>Tier C — Auxiliary</option>
            </select>
          </div>

          <div class="form-field">
            <label class="form-label">From Date</label>
            <input type="date" class="form-input" id="rpt-from" value="${UI.esc(state.reportFrom)}" />
          </div>

          <div class="form-field">
            <label class="form-label">To Date</label>
            <input type="date" class="form-input" id="rpt-to" value="${UI.esc(state.reportTo)}" />
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px; flex-wrap:wrap;">
          <button class="btn btn-sm btn-outline" id="rpt-csv-btn">${UI.icon('download')} Download CSV</button>
          <button class="btn btn-sm btn-dark" id="rpt-print-btn">${UI.icon('print')} Print / Save as PDF</button>
        </div>
      </div>

      <article class="report-sheet" id="printable-report">
        <div class="report-sheet-header">
          <div class="report-brand">
            <div class="brand-mark" style="color:#0F172A;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
            </div>
            <div>
              <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#B45309;">${UI.esc(state.store.companyName || 'Petroleum Operations Division')}</div>
              <h2 style="margin:2px 0 0; font-size:20px; font-weight:800; color:#0F172A;">${UI.esc(reportTitles[state.reportType])}</h2>
            </div>
          </div>

          <div class="report-meta-block">
            <div class="mono font-bold" style="color:#0F172A;">${refId}</div>
            <div>Generated: ${UI.formatDate(D.toISODate(new Date()))}</div>
            <div>Facility: <strong>${UI.esc(state.reportFacility === 'ALL' ? 'All Facilities' : state.reportFacility)}</strong></div>
            <div>Period: ${UI.formatDate(state.reportFrom)} – ${UI.formatDate(state.reportTo)}</div>
          </div>
        </div>

        ${reportBodyHTML}

        <div class="report-footer-sign">
          <div><div class="sign-line"></div><strong>Prepared By</strong><br>Maintenance Planning Engineer</div>
          <div><div class="sign-line"></div><strong>Reviewed By</strong><br>HSE &amp; Asset Integrity Lead</div>
          <div><div class="sign-line"></div><strong>Approved By</strong><br>Plant / Facility Manager</div>
        </div>
      </article>
    `;

    const bind = (id, key) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state[key] = e.target.value;
        renderReports();
      });
    };
    bind('rpt-type', 'reportType');
    bind('rpt-facility', 'reportFacility');
    bind('rpt-cat', 'reportCategory');
    bind('rpt-crit', 'reportCriticality');
    bind('rpt-from', 'reportFrom');
    bind('rpt-to', 'reportTo');

    document.getElementById('rpt-print-btn').addEventListener('click', () => window.print());
    document.getElementById('rpt-csv-btn').addEventListener('click', exportCurrentReportCSV);
  }

  function exportCurrentReportCSV() {
    const { assets, faults, history } = getReportDataset();
    const today = D.toISODate(new Date());
    if (state.reportType === 'assets') {
      exportAssetsCSV(assets, `equipment-register-${today}.csv`);
    } else if (state.reportType === 'overdue') {
      const overdue = assets.filter(isOverdue);
      exportAssetsCSV(overdue, `overdue-maintenance-${today}.csv`);
    } else if (state.reportType === 'faults') {
      exportFaultsCSV(faults, `fault-report-${today}.csv`);
    } else if (state.reportType === 'history') {
      exportHistoryCSV(history, `maintenance-history-${today}.csv`);
    } else {
      D.exportCSV(`executive-maintenance-summary-${today}.csv`,
        ['Tag', 'Name', 'Facility', 'Category', 'Criticality', 'Status', 'Last PM', 'Next PM', 'Days Delta', 'Open Faults', 'Period Spend (USD)'],
        assets.map((a) => [
          a.tag, a.name, a.facility, a.category, a.criticality, a.status,
          a.lastMaintenanceDate, a.nextMaintenanceDate, D.daysUntil(a.nextMaintenanceDate),
          faults.filter((f) => f.equipmentId === a.id && f.status !== 'Resolved').length,
          history.filter((h) => h.equipmentId === a.id).reduce((s, h) => s + Number(h.cost || 0), 0)
        ])
      );
      UI.toast('Executive report CSV exported.', 'success');
    }
  }

  function exportAssetsCSV(list, filename) {
    D.exportCSV(filename || `equipment-register-${D.toISODate(new Date())}.csv`,
      ['ID', 'Asset Tag', 'Name', 'Category', 'Facility', 'Area/Unit', 'Zone Class', 'Manufacturer', 'Model', 'Serial Number', 'Rating', 'Criticality', 'Status', 'PM Interval (Days)', 'Last PM', 'Next PM', 'Custodian', 'Notes'],
      list.map((a) => [a.id, a.tag, a.name, a.category, a.facility, a.area, a.zoneClass, a.manufacturer, a.model, a.serialNumber, a.rating, a.criticality, a.status, a.pmIntervalDays, a.lastMaintenanceDate, a.nextMaintenanceDate, a.custodian, a.notes])
    );
    UI.toast('Equipment CSV downloaded.', 'success');
  }

  function exportFaultsCSV(list, filename) {
    D.exportCSV(filename || `fault-log-${D.toISODate(new Date())}.csv`,
      ['Fault ID', 'Asset Tag', 'Asset Name', 'Reported Date', 'Severity', 'Category', 'HSE Impact', 'Status', 'Reported By', 'Description', 'Corrective Action', 'Resolved Date'],
      list.map((f) => {
        const a = assetById(f.equipmentId);
        return [f.id, a ? a.tag : '', a ? a.name : '', f.reportedDate, f.severity, f.category, f.safetyImpact ? 'Yes' : 'No', f.status, f.reportedBy, f.description, f.correctiveAction, f.resolvedDate];
      })
    );
    UI.toast('Fault log CSV downloaded.', 'success');
  }

  function exportHistoryCSV(list, filename) {
    D.exportCSV(filename || `maintenance-history-${D.toISODate(new Date())}.csv`,
      ['Record ID', 'Work Order', 'PTW Number', 'Asset Tag', 'Asset Name', 'Date', 'Type', 'Technician', 'Downtime (hrs)', 'Cost (USD)', 'Parts Used', 'Summary'],
      list.map((h) => {
        const a = assetById(h.equipmentId);
        return [h.id, h.workOrder, h.ptwNumber, a ? a.tag : '', a ? a.name : '', h.date, h.type, h.technician, h.downtimeHours, h.cost, h.partsUsed, h.summary];
      })
    );
    UI.toast('Maintenance history CSV downloaded.', 'success');
  }

  // ---------- MODALS & DRAWERS ----------

  function openAssetModal(existing) {
    const isEdit = Boolean(existing);
    const a = existing || {
      tag: '',
      name: '',
      category: D.CATEGORIES[0],
      facility: state.facilityFilter !== 'ALL' ? state.facilityFilter : D.FACILITIES[0],
      area: '',
      zoneClass: D.ZONE_CLASSES[1],
      manufacturer: '',
      model: '',
      serialNumber: '',
      installDate: D.toISODate(new Date()),
      rating: '',
      criticality: 'A',
      pmIntervalDays: 90,
      lastMaintenanceDate: D.toISODate(new Date()),
      nextMaintenanceDate: D.daysFromToday(90),
      status: 'Operational',
      custodian: '',
      notes: ''
    };

    const knownFac = Array.from(new Set([...D.FACILITIES, ...state.store.equipment.map((x) => x.facility), a.facility])).filter(Boolean);

    UI.openModal({
      title: isEdit ? `Edit Equipment — ${a.tag}` : 'Register New Petroleum Equipment',
      subtitle: isEdit ? 'Update technical specs, criticality tier, and maintenance dates' : 'Add an asset to the master registry with PM scheduling',
      bodyHTML: `
        <form id="asset-form" class="form-grid">
          <div class="form-field">
            <label class="form-label">Asset Tag <span class="req">*</span></label>
            <input class="form-input mono" name="tag" required placeholder="e.g. PMP-305A" value="${UI.esc(a.tag)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Equipment Name <span class="req">*</span></label>
            <input class="form-input" name="name" required placeholder="e.g. Booster Transfer Pump A" value="${UI.esc(a.name)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Category <span class="req">*</span></label>
            <select class="form-select" name="category">
              ${D.CATEGORIES.map((c) => `<option value="${UI.esc(c)}" ${a.category === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Facility / Site <span class="req">*</span></label>
            <input class="form-input" name="facility" list="facility-list" required value="${UI.esc(a.facility)}" />
            <datalist id="facility-list">
              ${knownFac.map((f) => `<option value="${UI.esc(f)}">`).join('')}
            </datalist>
          </div>
          <div class="form-field">
            <label class="form-label">Area / Process Unit</label>
            <input class="form-input" name="area" placeholder="e.g. CDU Unit 2" value="${UI.esc(a.area)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Hazardous Zone Class</label>
            <select class="form-select" name="zoneClass">
              ${D.ZONE_CLASSES.map((z) => `<option value="${UI.esc(z)}" ${a.zoneClass === z ? 'selected' : ''}>${UI.esc(z)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Manufacturer</label>
            <input class="form-input" name="manufacturer" placeholder="e.g. Flowserve" value="${UI.esc(a.manufacturer)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Model / Serial Number</label>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <input class="form-input" name="model" placeholder="Model" value="${UI.esc(a.model)}" />
              <input class="form-input mono" name="serialNumber" placeholder="Serial #" value="${UI.esc(a.serialNumber)}" />
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Pressure / Temp / Rating</label>
            <input class="form-input" name="rating" placeholder="e.g. 42 bar / 180°C" value="${UI.esc(a.rating)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Criticality Tier</label>
            <select class="form-select" name="criticality">
              ${D.CRITICALITY_LEVELS.map((l) => `<option value="${l.code}" ${a.criticality === l.code ? 'selected' : ''}>${UI.esc(l.label)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Operational Status</label>
            <select class="form-select" name="status">
              ${D.ASSET_STATUSES.map((s) => `<option value="${UI.esc(s)}" ${a.status === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Custodian / Engineer</label>
            <input class="form-input" name="custodian" placeholder="e.g. Eng. Chidi Okafor" value="${UI.esc(a.custodian)}" />
          </div>
          <div class="form-field">
            <label class="form-label">PM Interval (Days) <span class="req">*</span></label>
            <input type="number" min="1" max="1825" class="form-input tabular" id="asset-pm-interval" name="pmIntervalDays" required value="${a.pmIntervalDays}" />
          </div>
          <div class="form-field">
            <label class="form-label">Last Maintenance Date</label>
            <input type="date" class="form-input" id="asset-last-pm" name="lastMaintenanceDate" value="${UI.esc(a.lastMaintenanceDate)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Next Maintenance Date <span class="req">*</span></label>
            <input type="date" class="form-input" id="asset-next-pm" name="nextMaintenanceDate" required value="${UI.esc(a.nextMaintenanceDate)}" />
            <span class="form-hint">Auto-calculates from Last PM + Interval</span>
          </div>
          <div class="form-field">
            <label class="form-label">Commission / Install Date</label>
            <input type="date" class="form-input" name="installDate" value="${UI.esc(a.installDate)}" />
          </div>
          <div class="form-field full">
            <label class="form-label">Technical &amp; Safety Notes</label>
            <textarea class="form-textarea" name="notes" placeholder="API standards, seal plan, H2S requirements...">${UI.esc(a.notes)}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="save-asset-btn">${UI.icon('check')} ${isEdit ? 'Save Changes' : 'Register Equipment'}</button>
      `
    });

    const intervalEl = document.getElementById('asset-pm-interval');
    const lastEl = document.getElementById('asset-last-pm');
    const nextEl = document.getElementById('asset-next-pm');
    const recalc = () => {
      if (lastEl.value && intervalEl.value) {
        nextEl.value = D.addDaysToISO(lastEl.value, Number(intervalEl.value));
      }
    };
    intervalEl.addEventListener('change', recalc);
    lastEl.addEventListener('change', recalc);

    document.getElementById('save-asset-btn').addEventListener('click', () => {
      const form = document.getElementById('asset-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const data = {
        tag: String(fd.get('tag')).trim().toUpperCase(),
        name: String(fd.get('name')).trim(),
        category: fd.get('category'),
        facility: String(fd.get('facility')).trim(),
        area: String(fd.get('area')).trim(),
        zoneClass: fd.get('zoneClass'),
        manufacturer: String(fd.get('manufacturer')).trim(),
        model: String(fd.get('model')).trim(),
        serialNumber: String(fd.get('serialNumber')).trim(),
        rating: String(fd.get('rating')).trim(),
        criticality: fd.get('criticality'),
        status: fd.get('status'),
        custodian: String(fd.get('custodian')).trim(),
        pmIntervalDays: Math.max(1, Number(fd.get('pmIntervalDays') || 90)),
        lastMaintenanceDate: fd.get('lastMaintenanceDate') || '',
        nextMaintenanceDate: fd.get('nextMaintenanceDate') || '',
        installDate: fd.get('installDate') || '',
        notes: String(fd.get('notes')).trim()
      };

      if (isEdit) {
        Object.assign(existing, data);
        UI.toast(`${data.tag} updated.`, 'success');
      } else {
        const newAsset = { id: D.nextId(state.store.equipment, 'EQ', 1000), ...data };
        state.store.equipment.unshift(newAsset);
        UI.toast(`${data.tag} registered successfully.`, 'success');
      }
      UI.closeModal();
      persistAndRefresh();
    });
  }

  function openFaultModal({ existing, preselectAssetId } = {}) {
    if (state.store.equipment.length === 0) {
      UI.toast('Register at least one equipment item first.', 'danger');
      return;
    }
    const isEdit = Boolean(existing);
    const f = existing || {
      equipmentId: preselectAssetId || state.store.equipment[0].id,
      reportedDate: D.toISODate(new Date()),
      severity: 'High',
      category: D.FAULT_CATEGORIES[0],
      status: 'Open',
      safetyImpact: false,
      reportedBy: '',
      description: '',
      correctiveAction: '',
      resolvedDate: ''
    };

    UI.openModal({
      title: isEdit ? `Update Fault — ${f.id}` : 'Record Equipment Fault',
      subtitle: 'Document defects, leakages, instrumentation alarms, and corrective actions',
      bodyHTML: `
        <form id="fault-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Equipment Asset <span class="req">*</span></label>
            <select class="form-select" name="equipmentId" required>
              ${state.store.equipment.map((e) => `<option value="${e.id}" ${f.equipmentId === e.id ? 'selected' : ''}>${UI.esc(e.tag)} — ${UI.esc(e.name)} (${UI.esc(e.facility)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Fault Category</label>
            <select class="form-select" name="category">
              ${D.FAULT_CATEGORIES.map((c) => `<option value="${UI.esc(c)}" ${f.category === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Severity</label>
            <select class="form-select" name="severity">
              ${D.FAULT_SEVERITIES.map((s) => `<option value="${s}" ${f.severity === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Reported Date <span class="req">*</span></label>
            <input type="date" class="form-input" name="reportedDate" required value="${UI.esc(f.reportedDate)}" />
          </div>
          <div class="form-field">
            <label class="form-label">Fault Status</label>
            <select class="form-select" name="status" id="fault-status-sel">
              ${D.FAULT_STATUSES.map((s) => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Reported By <span class="req">*</span></label>
            <input class="form-input" name="reportedBy" required placeholder="Operator / Engineer name" value="${UI.esc(f.reportedBy)}" />
          </div>
          <div class="form-field" style="justify-content:flex-end;">
            <label class="checkbox-row">
              <input type="checkbox" name="safetyImpact" ${f.safetyImpact ? 'checked' : ''} />
              <span>Safety / Environmental (HSE) Hazard</span>
            </label>
          </div>
          <div class="form-field full">
            <label class="form-label">Fault Description &amp; Symptoms <span class="req">*</span></label>
            <textarea class="form-textarea" name="description" required placeholder="Describe readings, leak rate, LEL%, vibration mm/s, or alarm code...">${UI.esc(f.description)}</textarea>
          </div>
          <div class="form-field full">
            <label class="form-label">Corrective Action / Containment Plan</label>
            <textarea class="form-textarea" name="correctiveAction" placeholder="Immediate isolation, LOTO/PTW required, repair steps...">${UI.esc(f.correctiveAction)}</textarea>
          </div>
          ${!isEdit ? `
            <div class="form-field full">
              <label class="checkbox-row">
                <input type="checkbox" name="markAssetFault" checked />
                <span>Automatically flag equipment status as <strong>Fault / Restricted</strong> if Critical</span>
              </label>
            </div>
          ` : ''}
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="save-fault-btn">${UI.icon('check')} ${isEdit ? 'Update Fault' : 'Log Fault'}</button>
      `
    });

    document.getElementById('save-fault-btn').addEventListener('click', () => {
      const form = document.getElementById('fault-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const status = fd.get('status');
      const severity = fd.get('severity');
      const equipmentId = fd.get('equipmentId');
      const payload = {
        equipmentId,
        category: fd.get('category'),
        severity,
        reportedDate: fd.get('reportedDate'),
        status,
        safetyImpact: fd.get('safetyImpact') === 'on',
        reportedBy: String(fd.get('reportedBy')).trim(),
        description: String(fd.get('description')).trim(),
        correctiveAction: String(fd.get('correctiveAction')).trim(),
        resolvedDate: status === 'Resolved' ? (f.resolvedDate || D.toISODate(new Date())) : ''
      };

      if (isEdit) {
        Object.assign(existing, payload);
        UI.toast(`Fault ${existing.id} updated.`, 'success');
      } else {
        const id = D.nextId(state.store.faults, 'FLT', 2041);
        state.store.faults.unshift({ id, ...payload });
        if (fd.get('markAssetFault') === 'on' && severity === 'Critical') {
          const asset = assetById(equipmentId);
          if (asset) asset.status = 'Fault / Restricted';
        }
        UI.toast(`Fault ${id} recorded.`, 'success');
      }
      UI.closeModal();
      persistAndRefresh();
    });
  }

  function openRescheduleModal(asset) {
    UI.openModal({
      small: true,
      title: `Set Maintenance Date — ${asset.tag}`,
      subtitle: asset.name,
      bodyHTML: `
        <form id="reschedule-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Next Maintenance Date <span class="req">*</span></label>
            <input type="date" class="form-input" name="nextMaintenanceDate" required value="${UI.esc(asset.nextMaintenanceDate || D.toISODate(new Date()))}" />
          </div>
          <div class="form-field full">
            <label class="form-label">Recurring PM Interval (Days)</label>
            <input type="number" min="1" max="1825" class="form-input tabular" name="pmIntervalDays" value="${asset.pmIntervalDays}" />
          </div>
          <div class="form-field full">
            <label class="form-label">Operational Status</label>
            <select class="form-select" name="status">
              ${D.ASSET_STATUSES.map((s) => `<option value="${UI.esc(s)}" ${asset.status === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}
            </select>
          </div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="save-schedule-btn">${UI.icon('calendar')} Save Schedule</button>
      `
    });

    document.getElementById('save-schedule-btn').addEventListener('click', () => {
      const form = document.getElementById('reschedule-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      asset.nextMaintenanceDate = fd.get('nextMaintenanceDate');
      asset.pmIntervalDays = Math.max(1, Number(fd.get('pmIntervalDays') || asset.pmIntervalDays));
      asset.status = fd.get('status');
      UI.closeModal();
      UI.toast(`PM date updated for ${asset.tag}.`, 'success');
      persistAndRefresh();
    });
  }

  function openMaintenanceModal({ asset, faultToResolve } = {}) {
    if (state.store.equipment.length === 0) {
      UI.toast('Register at least one equipment item first.', 'danger');
      return;
    }
    const targetAsset = asset || (faultToResolve ? assetById(faultToResolve.equipmentId) : state.store.equipment[0]);
    const today = D.toISODate(new Date());
    const nextSuggested = targetAsset ? D.addDaysToISO(today, targetAsset.pmIntervalDays) : D.daysFromToday(90);
    const woNum = `WO-${new Date().getFullYear()}-${Math.floor(1200 + Math.random() * 800)}`;

    UI.openModal({
      title: faultToResolve ? `Resolve Fault & Log Maintenance (${faultToResolve.id})` : 'Record Completed Maintenance',
      subtitle: targetAsset ? `${targetAsset.tag} — ${targetAsset.name}` : 'Updates asset history and advances PM schedule',
      bodyHTML: `
        <form id="maint-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Equipment Asset <span class="req">*</span></label>
            <select class="form-select" name="equipmentId" id="maint-asset-sel" required>
              ${state.store.equipment.map((e) => `<option value="${e.id}" ${targetAsset && targetAsset.id === e.id ? 'selected' : ''}>${UI.esc(e.tag)} — ${UI.esc(e.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Maintenance Type</label>
            <select class="form-select" name="type">
              ${D.MAINTENANCE_TYPES.map((t) => `<option value="${UI.esc(t)}" ${(faultToResolve && t === 'Corrective (CM)') ? 'selected' : ''}>${UI.esc(t)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Completion Date <span class="req">*</span></label>
            <input type="date" class="form-input" name="date" id="maint-date" required value="${today}" />
          </div>
          <div class="form-field">
            <label class="form-label">Work Order #</label>
            <input class="form-input mono" name="workOrder" value="${woNum}" />
          </div>
          <div class="form-field">
            <label class="form-label">Permit-to-Work (PTW) #</label>
            <input class="form-input mono" name="ptwNumber" placeholder="e.g. PTW-2026-0914" />
          </div>
          <div class="form-field">
            <label class="form-label">Lead Technician / Contractor <span class="req">*</span></label>
            <input class="form-input" name="technician" required value="${UI.esc(targetAsset ? targetAsset.custodian : '')}" placeholder="Engineer or contractor name" />
          </div>
          <div class="form-field">
            <label class="form-label">Downtime (Hrs) / Cost (USD)</label>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <input type="number" step="0.5" min="0" class="form-input tabular" name="downtimeHours" placeholder="Hrs" value="2" />
              <input type="number" step="10" min="0" class="form-input tabular" name="cost" placeholder="USD" value="1500" />
            </div>
          </div>
          <div class="form-field full">
            <label class="form-label">Parts / Consumables Used</label>
            <input class="form-input" name="partsUsed" placeholder="e.g. Mechanical seal kit, spiral gaskets, ISO VG 46 oil" />
          </div>
          <div class="form-field full">
            <label class="form-label">Work Summary &amp; Verification Findings <span class="req">*</span></label>
            <textarea class="form-textarea" name="summary" required placeholder="Detail completed tasks, test readings, and sign-off status...">${UI.esc(faultToResolve ? `Resolved fault ${faultToResolve.id}: ${faultToResolve.correctiveAction || faultToResolve.description}` : '')}</textarea>
          </div>
          <div class="form-field">
            <label class="checkbox-row">
              <input type="checkbox" name="updateSchedule" ${faultToResolve ? '' : 'checked'} id="maint-update-sch" />
              <span>Advance Next PM Due Date</span>
            </label>
          </div>
          <div class="form-field">
            <input type="date" class="form-input" name="nextMaintenanceDate" id="maint-next-date" value="${nextSuggested}" />
          </div>
          <div class="form-field full">
            <label class="checkbox-row">
              <input type="checkbox" name="setOperational" checked />
              <span>Set equipment status back to <strong>Operational</strong></span>
            </label>
          </div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn-outline" data-modal-close>Cancel</button>
        <button class="btn btn-success" id="save-maint-btn">${UI.icon('check')} Save Maintenance Record</button>
      `
    });

    const assetSel = document.getElementById('maint-asset-sel');
    const dateEl = document.getElementById('maint-date');
    const nextDateEl = document.getElementById('maint-next-date');
    const recalcNext = () => {
      const a = assetById(assetSel.value);
      if (a && dateEl.value) {
        nextDateEl.value = D.addDaysToISO(dateEl.value, a.pmIntervalDays);
      }
    };
    assetSel.addEventListener('change', recalcNext);
    dateEl.addEventListener('change', recalcNext);

    document.getElementById('save-maint-btn').addEventListener('click', () => {
      const form = document.getElementById('maint-form');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const eqId = fd.get('equipmentId');
      const doneDate = fd.get('date');
      const record = {
        id: D.nextId(state.store.history, 'MNT', 5018),
        equipmentId: eqId,
        date: doneDate,
        type: fd.get('type'),
        workOrder: String(fd.get('workOrder')).trim(),
        ptwNumber: String(fd.get('ptwNumber')).trim(),
        technician: String(fd.get('technician')).trim(),
        downtimeHours: Number(fd.get('downtimeHours') || 0),
        cost: Number(fd.get('cost') || 0),
        partsUsed: String(fd.get('partsUsed')).trim(),
        summary: String(fd.get('summary')).trim(),
        verified: true
      };
      state.store.history.unshift(record);

      const eqObj = assetById(eqId);
      if (eqObj) {
        if (fd.get('updateSchedule') === 'on') {
          eqObj.lastMaintenanceDate = doneDate;
          eqObj.nextMaintenanceDate = fd.get('nextMaintenanceDate') || D.addDaysToISO(doneDate, eqObj.pmIntervalDays);
        } else if (!eqObj.lastMaintenanceDate || doneDate > eqObj.lastMaintenanceDate) {
          eqObj.lastMaintenanceDate = doneDate;
        }
        if (fd.get('setOperational') === 'on') {
          eqObj.status = 'Operational';
        }
      }

      if (faultToResolve) {
        faultToResolve.status = 'Resolved';
        faultToResolve.resolvedDate = doneDate;
      }

      UI.closeModal();
      UI.toast(faultToResolve ? `Fault ${faultToResolve.id} resolved & work logged.` : `Maintenance logged for ${eqObj ? eqObj.tag : eqId}.`, 'success');
      persistAndRefresh();
    });
  }

  function openAssetDrawer(asset) {
    const assetFaults = state.store.faults.filter((f) => f.equipmentId === asset.id).sort((a, b) => b.reportedDate.localeCompare(a.reportedDate));
    const assetHistory = state.store.history.filter((h) => h.equipmentId === asset.id).sort((a, b) => b.date.localeCompare(a.date));
    const totalSpend = assetHistory.reduce((s, h) => s + Number(h.cost || 0), 0);

    UI.openDrawer({
      headerHTML: `
        <div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
            <span class="tag-pill">${UI.esc(asset.tag)}</span>
            ${UI.critBadge(asset.criticality)}
            ${UI.assetStatusPill(asset.status)}
          </div>
          <h2 id="drawer-title" style="margin:0; font-size:18px; font-weight:800;">${UI.esc(asset.name)}</h2>
          <div class="text-muted" style="font-size:12.5px; margin-top:2px;">${UI.esc(asset.facility)} · ${UI.esc(asset.area)}</div>
        </div>
      `,
      bodyHTML: `
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:18px;">
          <button class="btn btn-sm btn-success" data-drawer-action="complete-pm" data-id="${asset.id}">${UI.icon('check')} Complete PM</button>
          <button class="btn btn-sm btn-outline" data-drawer-action="reschedule" data-id="${asset.id}">${UI.icon('calendar')} Set PM Date</button>
          <button class="btn btn-sm btn-outline" data-drawer-action="log-fault" data-id="${asset.id}">${UI.icon('alert')} Log Fault</button>
          <button class="btn btn-sm btn-outline" data-drawer-action="edit" data-id="${asset.id}">${UI.icon('edit')} Edit</button>
          <button class="btn btn-sm btn-danger-outline" data-drawer-action="delete" data-id="${asset.id}">${UI.icon('trash')}</button>
        </div>

        <div class="detail-grid">
          <div class="detail-item"><div class="detail-label">Category</div><div class="detail-val">${UI.esc(asset.category)}</div></div>
          <div class="detail-item"><div class="detail-label">Zone Class</div><div class="detail-val">${UI.esc(asset.zoneClass)}</div></div>
          <div class="detail-item"><div class="detail-label">Manufacturer / Model</div><div class="detail-val">${UI.esc(asset.manufacturer || '—')} ${UI.esc(asset.model)}</div></div>
          <div class="detail-item"><div class="detail-label">Serial Number</div><div class="detail-val mono">${UI.esc(asset.serialNumber || '—')}</div></div>
          <div class="detail-item"><div class="detail-label">Operating Rating</div><div class="detail-val">${UI.esc(asset.rating || '—')}</div></div>
          <div class="detail-item"><div class="detail-label">Custodian</div><div class="detail-val">${UI.esc(asset.custodian || '—')}</div></div>
          <div class="detail-item"><div class="detail-label">Last Maintenance</div><div class="detail-val tabular">${UI.formatDate(asset.lastMaintenanceDate)}</div></div>
          <div class="detail-item"><div class="detail-label">Next PM Due (${asset.pmIntervalDays}d)</div><div class="detail-val tabular">${UI.formatDate(asset.nextMaintenanceDate)} ${UI.duePill(asset.nextMaintenanceDate)}</div></div>
          <div class="detail-item"><div class="detail-label">Installed</div><div class="detail-val tabular">${UI.formatDate(asset.installDate)}</div></div>
          <div class="detail-item"><div class="detail-label">Lifetime Logged Spend</div><div class="detail-val tabular">${UI.formatCurrency(totalSpend)}</div></div>
        </div>

        ${asset.notes ? `<div class="detail-item" style="margin-bottom:18px;"><div class="detail-label">Technical / HSE Notes</div><div style="margin-top:4px; font-size:13px; color:var(--text-secondary);">${UI.esc(asset.notes)}</div></div>` : ''}

        <hr class="divider" />
        <h4 style="margin:0 0 12px; font-size:13.5px; text-transform:uppercase; letter-spacing:0.04em;">Equipment Fault History (${assetFaults.length})</h4>
        ${assetFaults.length === 0
          ? '<p class="text-muted" style="font-size:13px;">No faults recorded for this asset.</p>'
          : `<div class="timeline" style="margin-bottom:20px;">${assetFaults.map((f) => `
              <div class="timeline-item is-fault">
                <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                  <strong>${UI.esc(f.id)} · ${UI.esc(f.category)}</strong>
                  <span>${UI.severityPill(f.severity)} ${UI.faultStatusPill(f.status)}</span>
                </div>
                <div class="text-muted" style="font-size:11.5px; margin-bottom:4px;">${UI.formatDate(f.reportedDate)} · By ${UI.esc(f.reportedBy)}</div>
                <div style="font-size:12.5px;">${UI.esc(f.description)}</div>
              </div>
            `).join('')}</div>`}

        <hr class="divider" />
        <h4 style="margin:0 0 12px; font-size:13.5px; text-transform:uppercase; letter-spacing:0.04em;">Maintenance History (${assetHistory.length})</h4>
        ${assetHistory.length === 0
          ? '<p class="text-muted" style="font-size:13px;">No maintenance records logged yet.</p>'
          : `<div class="timeline">${assetHistory.map((h) => `
              <div class="timeline-item">
                <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                  <strong>${UI.esc(h.type)}</strong>
                  <span class="tabular font-semibold">${UI.formatCurrency(h.cost)}</span>
                </div>
                <div class="text-muted mono" style="font-size:11px; margin-bottom:4px;">${UI.formatDate(h.date)} · ${UI.esc(h.workOrder || h.id)} ${h.ptwNumber ? '· ' + UI.esc(h.ptwNumber) : ''}</div>
                <div style="font-size:12.5px;">${UI.esc(h.summary)}</div>
                <div class="text-muted" style="font-size:11.5px; margin-top:4px;">Tech: ${UI.esc(h.technician)} · Downtime: ${Number(h.downtimeHours || 0).toFixed(1)}h</div>
              </div>
            `).join('')}</div>`}
      `
    });

    const body = document.getElementById('drawer-body');
    body.querySelectorAll('[data-drawer-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-drawer-action');
        UI.closeDrawer();
        if (act === 'complete-pm') openMaintenanceModal({ asset });
        else if (act === 'reschedule') openRescheduleModal(asset);
        else if (act === 'log-fault') openFaultModal({ preselectAssetId: asset.id });
        else if (act === 'edit') openAssetModal(asset);
        else if (act === 'delete') confirmDeleteAsset(asset);
      });
    });
  }

  function confirmDeleteAsset(asset) {
    UI.openModal({
      small: true,
      title: `Delete Equipment ${asset.tag}?`,
      subtitle: 'This action removes the asset from the registry.',
      bodyHTML: `<p style="margin:0; font-size:13.5px; color:var(--text-secondary);">Are you sure you want to delete <strong>${UI.esc(asset.name)}</strong>? Associated fault and history logs will remain archived without the linked asset.</p>`,
      footerHTML: `
        <button class="btn btn-outline" data-modal-close>Cancel</button>
        <button class="btn btn-danger-outline" id="confirm-del-btn" style="background:var(--danger); color:#fff; border-color:var(--danger);">Delete Asset</button>
      `
    });
    document.getElementById('confirm-del-btn').addEventListener('click', () => {
      state.store.equipment = state.store.equipment.filter((e) => e.id !== asset.id);
      UI.closeModal();
      UI.toast(`${asset.tag} removed from registry.`, 'success');
      persistAndRefresh();
    });
  }

  function openSettingsModal() {
    UI.openModal({
      small: true,
      title: 'Workspace Data & Backup',
      subtitle: 'All records persist locally in your browser storage.',
      bodyHTML: `
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="form-field">
            <label class="form-label">Company Name (Shown on Printed Reports)</label>
            <div style="display:flex; gap:8px;">
              <input class="form-input" id="company-name-input" value="${UI.esc(state.store.companyName || '')}" />
              <button class="btn btn-sm btn-dark" id="save-company-btn">Save</button>
            </div>
          </div>

          <hr class="divider" style="margin:4px 0;" />

          <div style="display:flex; flex-direction:column; gap:8px;">
            <button class="btn btn-outline" id="export-json-btn">${UI.icon('download')} Export Full Backup (JSON)</button>
            <label class="btn btn-outline" style="cursor:pointer;">
              ${UI.icon('database')} Import Backup (JSON)
              <input type="file" id="import-json-input" accept=".json" class="hidden" />
            </label>
            <button class="btn btn-danger-outline" id="reset-demo-btn">${UI.icon('trash')} Reset to Petroleum Demo Data</button>
          </div>
          <p class="form-hint" style="margin:0;">
            Current store: <strong>${state.store.equipment.length}</strong> assets · <strong>${state.store.faults.length}</strong> faults · <strong>${state.store.history.length}</strong> maintenance records.
          </p>
        </div>
      `,
      footerHTML: `<button class="btn btn-primary" data-modal-close>Done</button>`
    });

    document.getElementById('save-company-btn').addEventListener('click', () => {
      state.store.companyName = document.getElementById('company-name-input').value.trim() || 'Meridian Energy & Petroleum Ltd.';
      D.saveStore(state.store);
      UI.toast('Company name updated.', 'success');
      if (state.activeView === 'reports') renderReports();
    });

    document.getElementById('export-json-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.store, null, 2)], { type: 'application/json' });
      D.triggerDownload(blob, `petrokeep-backup-${D.toISODate(new Date())}.json`);
      UI.toast('JSON backup exported.', 'success');
    });

    document.getElementById('import-json-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed.equipment || !parsed.faults || !parsed.history) throw new Error('Invalid format');
          state.store = parsed;
          UI.closeModal();
          UI.toast('Backup imported successfully.', 'success');
          persistAndRefresh();
        } catch {
          UI.toast('Invalid backup file format.', 'danger');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('reset-demo-btn').addEventListener('click', () => {
      if (!window.confirm('Reset all local data back to the initial petroleum demo dataset?')) return;
      state.store = D.resetStore();
      UI.closeModal();
      UI.toast('Demo dataset restored.', 'success');
      persistAndRefresh();
    });
  }

  // ---------- GLOBAL EVENT DELEGATION ----------

  function bindEvents() {
    // Navigation buttons
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
    });

    // Mobile sidebar toggle
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    document.getElementById('menu-toggle-btn').addEventListener('click', () => {
      sidebar.classList.add('open');
      backdrop.classList.add('open');
    });
    const closeNav = () => { sidebar.classList.remove('open'); backdrop.classList.remove('open'); };
    document.getElementById('sidebar-close-btn').addEventListener('click', closeNav);
    backdrop.addEventListener('click', closeNav);

    // Topbar controls
    document.getElementById('global-facility-filter').addEventListener('change', (e) => {
      state.facilityFilter = e.target.value;
      updateSidebarBadges();
      renderActiveView();
    });
    document.getElementById('global-search').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderActiveView();
    });
    document.getElementById('quick-add-asset-btn').addEventListener('click', () => openAssetModal());
    document.getElementById('quick-fault-btn').addEventListener('click', () => openFaultModal());
    document.getElementById('open-settings-btn').addEventListener('click', openSettingsModal);

    // Modal & Drawer close
    document.getElementById('modal-close-btn').addEventListener('click', UI.closeModal);
    document.getElementById('modal-root').addEventListener('click', (e) => {
      if (e.target.id === 'modal-root' || e.target.hasAttribute('data-modal-close')) UI.closeModal();
    });
    document.getElementById('drawer-close-btn').addEventListener('click', UI.closeDrawer);
    document.getElementById('drawer-root').addEventListener('click', (e) => {
      if (e.target.id === 'drawer-root') UI.closeDrawer();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { UI.closeModal(); UI.closeDrawer(); }
    });

    // Delegated main content actions
    document.getElementById('main-content').addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        switchView(navEl.getAttribute('data-nav'));
        return;
      }

      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');

      switch (action) {
        case 'open-asset': {
          const a = assetById(id);
          if (a) openAssetDrawer(a);
          break;
        }
        case 'new-asset':
          openAssetModal();
          break;
        case 'edit-asset': {
          const a = assetById(id);
          if (a) openAssetModal(a);
          break;
        }
        case 'log-fault':
          openFaultModal({ preselectAssetId: btn.getAttribute('data-asset-id') || null });
          break;
        case 'edit-fault': {
          const f = state.store.faults.find((x) => x.id === id);
          if (f) openFaultModal({ existing: f });
          break;
        }
        case 'resolve-fault': {
          const f = state.store.faults.find((x) => x.id === id);
          if (f) openMaintenanceModal({ faultToResolve: f });
          break;
        }
        case 'delete-fault': {
          const f = state.store.faults.find((x) => x.id === id);
          if (f && window.confirm(`Delete fault ${f.id}?`)) {
            state.store.faults = state.store.faults.filter((x) => x.id !== id);
            UI.toast(`Fault ${f.id} deleted.`);
            persistAndRefresh();
          }
          break;
        }
        case 'reschedule': {
          const a = assetById(id);
          if (a) openRescheduleModal(a);
          break;
        }
        case 'complete-pm': {
          const a = assetById(id);
          if (a) openMaintenanceModal({ asset: a });
          break;
        }
        case 'log-maintenance':
          openMaintenanceModal();
          break;
        case 'delete-history': {
          const h = state.store.history.find((x) => x.id === id);
          if (h && window.confirm(`Delete maintenance record ${h.workOrder || h.id}?`)) {
            state.store.history = state.store.history.filter((x) => x.id !== id);
            UI.toast('Maintenance record deleted.');
            persistAndRefresh();
          }
          break;
        }
        case 'go-schedule-overdue':
          state.scheduleTab = 'overdue';
          switchView('schedule');
          break;
        case 'go-reports-overdue':
          state.reportType = 'overdue';
          switchView('reports');
          break;
        case 'export-assets-csv':
          exportAssetsCSV(getScopedEquipment());
          break;
        case 'export-faults-csv':
          exportFaultsCSV(getScopedFaults());
          break;
        case 'export-history-csv':
          exportHistoryCSV(getScopedHistory());
          break;
      }
    });
  }

  // ---------- INIT ----------

  function init() {
    UI.hydrateIcons();
    updateSidebarClock();
    updateFacilityOptions();
    updateSidebarBadges();
    bindEvents();
    renderDashboard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
