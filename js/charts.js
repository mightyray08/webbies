/* ==========================================================================
   PetroKeep CMMS — Zero-Dependency Crisp SVG Charts
   ========================================================================== */

(function (global) {
  'use strict';

  function renderDonut(segments, centerValue, centerLabel) {
    const total = segments.reduce((acc, s) => acc + s.value, 0);
    const size = 168;
    const stroke = 22;
    const radius = (size - stroke) / 2;
    const circ = 2 * Math.PI * radius;

    let offset = 0;
    const slices = total > 0
      ? segments
          .filter((s) => s.value > 0)
          .map((s) => {
            const len = (s.value / total) * circ;
            const dash = `${len.toFixed(2)} ${(circ - len).toFixed(2)}`;
            const curOffset = (-offset).toFixed(2);
            offset += len;
            const pct = Math.round((s.value / total) * 100);
            return `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="transparent"
              stroke="${s.color}" stroke-width="${stroke}"
              stroke-dasharray="${dash}" stroke-dashoffset="${curOffset}"
              transform="rotate(-90 ${size / 2} ${size / 2})"
              data-tip="${PetroUI.esc(s.label)}: ${s.value} (${pct}%)"
              style="cursor:pointer; transition:opacity 0.15s;" />`;
          })
          .join('')
      : `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="transparent" stroke="#E2E8F0" stroke-width="${stroke}" />`;

    const legend = segments
      .map((s) => {
        const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
        return `
          <div class="legend-row">
            <span class="legend-label">
              <span class="legend-swatch" style="background:${s.color}"></span>
              ${PetroUI.esc(s.label)}
            </span>
            <span class="tabular font-semibold">${s.value} <span class="text-muted">(${pct}%)</span></span>
          </div>`;
      })
      .join('');

    return `
      <div class="donut-layout">
        <div style="position:relative; width:${size}px; height:${size}px; flex-shrink:0; margin:0 auto;">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="transparent" stroke="#F1F5F9" stroke-width="${stroke}" />
            ${slices}
          </svg>
          <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; pointer-events:none;">
            <div style="font-size:26px; font-weight:800; line-height:1; color:#0F172A;" class="tabular">${PetroUI.esc(centerValue)}</div>
            <div style="font-size:11px; font-weight:600; color:#64748B; margin-top:4px; text-transform:uppercase; letter-spacing:0.04em;">${PetroUI.esc(centerLabel)}</div>
          </div>
        </div>
        <div class="donut-legend">${legend}</div>
      </div>
    `;
  }

  function renderMonthlyBarChart(history) {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        preventive: 0,
        corrective: 0,
        inspection: 0,
        totalCost: 0
      });
    }

    for (const rec of history) {
      const ym = String(rec.date || '').slice(0, 7);
      const bucket = months.find((m) => m.key === ym);
      if (!bucket) continue;
      bucket.totalCost += Number(rec.cost || 0);
      if (rec.type === 'Corrective (CM)') bucket.corrective += 1;
      else if (rec.type === 'Preventive (PM)' || rec.type === 'Turnaround / Overhaul') bucket.preventive += 1;
      else bucket.inspection += 1;
    }

    const maxVal = Math.max(4, ...months.map((m) => m.preventive + m.corrective + m.inspection));
    const chartW = 460;
    const chartH = 190;
    const padL = 32;
    const padR = 14;
    const padT = 16;
    const padB = 34;
    const innerW = chartW - padL - padR;
    const innerH = chartH - padT - padB;
    const colW = innerW / months.length;
    const barW = Math.min(34, colW * 0.56);

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + innerH * (1 - t);
      const val = Math.round(maxVal * t);
      return `
        <line x1="${padL}" y1="${y}" x2="${chartW - padR}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="${t === 0 ? '' : '3 3'}" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748B" font-family="Inter,sans-serif">${val}</text>
      `;
    }).join('');

    const bars = months.map((m, idx) => {
      const cx = padL + idx * colW + colW / 2;
      const x = cx - barW / 2;
      let yCursor = padT + innerH;

      const segs = [
        { val: m.preventive, color: '#059669', name: 'PM / Overhaul' },
        { val: m.inspection, color: '#2563EB', name: 'NDT / Inspection / Cal.' },
        { val: m.corrective, color: '#D97706', name: 'Corrective' }
      ];

      const rects = segs.map((s) => {
        if (s.val <= 0) return '';
        const h = (s.val / maxVal) * innerH;
        yCursor -= h;
        return `<rect x="${x}" y="${yCursor}" width="${barW}" height="${Math.max(h, 2)}" rx="2" fill="${s.color}"
          data-tip="${m.label} · ${s.name}: ${s.val} job(s) · Total Spend ${PetroUI.formatCurrency(m.totalCost)}"
          style="cursor:pointer;" />`;
      }).join('');

      return `
        ${rects}
        <text x="${cx}" y="${chartH - 12}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569" font-family="Inter,sans-serif">${m.label}</text>
      `;
    }).join('');

    return `
      <div style="width:100%;">
        <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%; height:auto; display:block;">
          ${gridLines}
          ${bars}
        </svg>
        <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap; margin-top:8px; font-size:11.5px; color:#475569;">
          <span style="display:inline-flex; align-items:center; gap:6px;"><span class="legend-swatch" style="background:#059669"></span>PM / Overhaul</span>
          <span style="display:inline-flex; align-items:center; gap:6px;"><span class="legend-swatch" style="background:#2563EB"></span>Inspection / NDT / Cal.</span>
          <span style="display:inline-flex; align-items:center; gap:6px;"><span class="legend-swatch" style="background:#D97706"></span>Corrective (CM)</span>
        </div>
      </div>
    `;
  }

  function renderHorizontalBars(items) {
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    return items.map((i) => {
      const pct = Math.round((i.value / maxVal) * 100);
      return `
        <div class="bar-row" data-tip="${PetroUI.esc(i.label)}: ${PetroUI.esc(i.displayValue || i.value)}">
          <div class="bar-row-head">
            <span>${PetroUI.esc(i.label)}</span>
            <span class="tabular" style="color:${i.color}">${PetroUI.esc(i.displayValue || i.value)}</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${i.value > 0 ? Math.max(4, pct) : 0}%; background:${i.color};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  global.PetroCharts = {
    renderDonut,
    renderMonthlyBarChart,
    renderHorizontalBars
  };
})(window);
