(() => {
  'use strict';

  const STORAGE_KEY = 'modern_stone_erp_local_v4';
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzpT_SmWjQpFf306JHlwZXJ_ErM9uf1sL61dwE27ED-TfwP2vZ4d96aPdVEXJx8Oq3AFQ/exec';

  const todayISO = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const fmt2 = (n) => (Number(n) || 0).toFixed(2);
  const fmt3 = (n) => (Number(n) || 0).toFixed(3);

  const defaultState = {
    activeDept: 'sawing-dept',
    activeSawingTab: 'entry',
    blocks: [],
    sawings: [],
    bridges: []
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        activeDept: parsed.activeDept || 'sawing-dept',
        activeSawingTab: parsed.activeSawingTab || 'entry',
        blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
        sawings: Array.isArray(parsed.sawings) ? parsed.sawings : [],
        bridges: Array.isArray(parsed.bridges) ? parsed.bridges : []
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const palette = {
      success: 'bg-emerald-900 text-white border-emerald-400',
      warn: 'bg-amber-900 text-white border-amber-400',
      error: 'bg-rose-900 text-white border-rose-400'
    };
    const el = document.createElement('div');
    el.className = `pointer-events-auto px-4 py-3 rounded-xl border-r-4 shadow-xl text-xs font-bold animate-card-in ${palette[type] || palette.success}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  function setSyncBadge(label, mode = 'local') {
    const el = document.getElementById('syncStatusBadge');
    if (!el) return;
    const dotClass = mode === 'ok' ? 'bg-emerald-400' : mode === 'err' ? 'bg-rose-400' : 'bg-amber-400';
    el.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span>${label}</span>`;
  }

  function downloadCSV(filename, rows) {
    const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // إرسال فقط (بدون أي GET أو استرجاع بيانات من Google Sheets)
  async function pushOnlyToSheet() {
    setSyncBadge('جاري الإرسال للشيت...', 'local');
    try {
      const payload = {
        action: 'pushBackup',
        restoreDisabled: true,
        timestamp: new Date().toISOString(),
        data: {
          blocks: state.blocks,
          sawings: state.sawings,
          bridges: state.bridges
        }
      };
      const res = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSyncBadge('تم الإرسال (بدون استرجاع)', 'ok');
      showToast('تم إرسال النسخة الحالية إلى Google Sheets بدون سحب أي بيانات');
    } catch {
      setSyncBadge('فشل الإرسال - محفوظ محلياً', 'err');
      showToast('تعذر الإرسال للشيت، بياناتك محفوظة محلياً', 'warn');
    }
  }

  function printElementById(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const prevId = el.id;
    el.id = 'printActiveContainer';
    const cleanup = () => {
      if (el.id === 'printActiveContainer') el.id = prevId;
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    try {
      window.print();
    } finally {
      setTimeout(cleanup, 400);
    }
  }

  function getBlockRemainingM3(blockNumber) {
    const blk = state.blocks.find(b => b.blockNumber === blockNumber);
    if (!blk) return 0;
    const used = state.sawings
      .filter(s => s.blockNumber === blockNumber)
      .reduce((acc, s) => acc + (Number(s.deductedM3) || 0), 0);
    return Math.max(0, (Number(blk.m3) || 0) - used);
  }

  function switchDept(deptId) {
    state.activeDept = deptId;
    saveState();
    document.getElementById('sawing-dept')?.classList.toggle('hidden', deptId !== 'sawing-dept');
    document.getElementById('bridge-dept')?.classList.toggle('hidden', deptId !== 'bridge-dept');
    document.querySelectorAll('.dept-btn').forEach(btn => {
      const active = btn.dataset.deptBtn === deptId;
      btn.classList.toggle('tab-active', active && deptId === 'sawing-dept');
      btn.classList.toggle('tab-active-bridge', active && deptId === 'bridge-dept');
    });
  }

  function switchSawingTab(tab) {
    state.activeSawingTab = tab;
    saveState();
    const panels = ['entry', 'stock', 'sawing', 'edging', 'archive'];
    panels.forEach(p => {
      document.getElementById(`sawing-panel-${p}`)?.classList.toggle('hidden', p !== tab);
    });
    document.querySelectorAll('.sawing-tab').forEach(btn => {
      const active = btn.dataset.sawingTab === tab;
      btn.classList.toggle('tab-active', active);
      btn.classList.toggle('bg-white', !active);
    });
  }

  function renderTables() {
    // Stock & Archive
    const stockBody = document.getElementById('stockTableBody');
    const archiveBody = document.getElementById('archiveTableBody');
    if (stockBody && archiveBody) {
      stockBody.innerHTML = '';
      archiveBody.innerHTML = '';

      if (!state.blocks.length) {
        stockBody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-400">لا توجد بلوكات مسجلة</td></tr>';
        archiveBody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-400">لا توجد بلوكات مؤرشفة</td></tr>';
      } else {
        state.blocks.forEach(b => {
          const rem = getBlockRemainingM3(b.blockNumber);
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td class="p-2.5">${b.date}</td>
            <td class="p-2.5 font-bold">${b.blockNumber}</td>
            <td class="p-2.5">${b.quarry || '-'}</td>
            <td class="p-2.5">${b.material}</td>
            <td class="p-2.5">${b.length} × ${b.width} × ${b.height}</td>
            <td class="p-2.5">${fmt3(b.m3)}</td>
            <td class="p-2.5 font-bold ${rem <= 0.05 ? 'text-rose-600' : 'text-emerald-700'}">${fmt3(rem)}</td>
            <td class="p-2.5 no-print"><button data-del-block="${b.id}" class="text-rose-600 font-bold">حذف</button></td>
          `;
          if (rem <= 0.05) {
            const ar = document.createElement('tr');
            ar.innerHTML = `
              <td class="p-2.5 font-bold">${b.blockNumber}</td>
              <td class="p-2.5">${b.material}</td>
              <td class="p-2.5">${fmt3(b.m3)}</td>
              <td class="p-2.5">${fmt3(rem)}</td>
              <td class="p-2.5 text-slate-500">منتهي / مؤرشف</td>
            `;
            archiveBody.appendChild(ar);
          } else {
            stockBody.appendChild(tr);
          }
        });
        if (!stockBody.children.length) {
          stockBody.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-slate-400">كل البلوكات انتهت وتم نقلها للأرشيف</td></tr>';
        }
        if (!archiveBody.children.length) {
          archiveBody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-400">لا توجد بلوكات منتهية بعد</td></tr>';
        }
      }
    }

    // Sawing & Edging
    const sawBody = document.getElementById('sawingTableBody');
    const edgeBody = document.getElementById('edgingTableBody');
    if (sawBody && edgeBody) {
      sawBody.innerHTML = '';
      edgeBody.innerHTML = '';
      if (!state.sawings.length) {
        sawBody.innerHTML = '<tr><td colspan="13" class="p-4 text-center text-slate-400">لا توجد سجلات نشر</td></tr>';
        edgeBody.innerHTML = '<tr><td colspan="10" class="p-4 text-center text-slate-400">لا توجد سجلات أدد</td></tr>';
      } else {
        state.sawings.forEach(s => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td class="p-2.5">${s.date}</td>
            <td class="p-2.5">${s.orderNumber || '-'}</td>
            <td class="p-2.5 font-bold">${s.blockNumber}</td>
            <td class="p-2.5">${s.craftsman}</td>
            <td class="p-2.5">${s.length}</td>
            <td class="p-2.5">${s.width}</td>
            <td class="p-2.5">${s.thickness}</td>
            <td class="p-2.5">${s.slices}</td>
            <td class="p-2.5">${fmt2(s.m2)}</td>
            <td class="p-2.5">${fmt3(s.deductedM3)}</td>
            <td class="p-2.5">${s.edgingCraftsman || '-'}</td>
            <td class="p-2.5">${s.status}</td>
            <td class="p-2.5 no-print">
              <button data-toggle-edge="${s.id}" class="text-purple-700 font-bold ml-2">تأكيد أدد</button>
              <button data-del-saw="${s.id}" class="text-rose-600 font-bold">حذف</button>
            </td>
          `;
          sawBody.appendChild(tr);

          const adjLen = Math.max(0, (Number(s.length) || 0) - 20);
          const adjM2 = (adjLen * (Number(s.width) || 0) * (Number(s.slices) || 0)) / 10000;
          const er = document.createElement('tr');
          er.innerHTML = `
            <td class="p-2.5">${s.date}</td>
            <td class="p-2.5">${s.orderNumber || '-'}</td>
            <td class="p-2.5 font-bold">${s.blockNumber}</td>
            <td class="p-2.5">${s.length}</td>
            <td class="p-2.5 font-bold text-purple-800">${adjLen}</td>
            <td class="p-2.5">${s.width}</td>
            <td class="p-2.5">${s.slices}</td>
            <td class="p-2.5">${fmt2(adjM2)}</td>
            <td class="p-2.5">${s.edgingCraftsman || '-'}</td>
            <td class="p-2.5">${s.status}</td>
          `;
          edgeBody.appendChild(er);
        });
      }
    }

    // Bridge
    const bridgeBody = document.getElementById('bridgeTableBody');
    if (bridgeBody) {
      bridgeBody.innerHTML = '';
      if (!state.bridges.length) {
        bridgeBody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-400">لا توجد ورديات فرايز</td></tr>';
      } else {
        state.bridges.forEach(br => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td class="p-2.5">${br.date}</td>
            <td class="p-2.5 font-bold">${br.machine}</td>
            <td class="p-2.5">${br.operator}</td>
            <td class="p-2.5">${fmt2(br.total)}</td>
            <td class="p-2.5">${br.notes || '-'}</td>
            <td class="p-2.5 no-print"><button data-del-bridge="${br.id}" class="text-rose-600 font-bold">حذف</button></td>
          `;
          bridgeBody.appendChild(tr);
        });
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const today = todayISO();
    ['blockDate', 'sawDate', 'bridgeDate'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = today;
    });

    switchDept(state.activeDept);
    switchSawingTab(state.activeSawingTab);
    renderTables();

    document.querySelectorAll('.dept-btn').forEach(btn => {
      btn.addEventListener('click', () => switchDept(btn.dataset.deptBtn));
    });

    document.querySelectorAll('.sawing-tab').forEach(btn => {
      btn.addEventListener('click', () => switchSawingTab(btn.dataset.sawingTab));
    });

    document.getElementById('blockForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const length = Number(document.getElementById('blockLength').value) || 0;
      const width = Number(document.getElementById('blockWidth').value) || 0;
      const height = Number(document.getElementById('blockHeight').value) || 0;
      const m3 = (length * width * height) / 1000000;

      state.blocks.push({
        id: `blk_${Date.now()}`,
        date: document.getElementById('blockDate').value || todayISO(),
        blockNumber: document.getElementById('blockNumber').value.trim(),
        quarry: document.getElementById('blockQuarry').value.trim(),
        material: document.getElementById('blockMaterial').value.trim(),
        length,
        width,
        height,
        m3
      });
      saveState();
      renderTables();
      e.target.reset();
      document.getElementById('blockDate').value = todayISO();
      showToast('تم حفظ البلوك محلياً');
    });

    document.getElementById('sawingForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const length = Number(document.getElementById('sawLength').value) || 0;
      const width = Number(document.getElementById('sawWidth').value) || 0;
      const thickness = Number(document.getElementById('sawThickness').value) || 0;
      const slices = Number(document.getElementById('sawSlices').value) || 0;
      const m2 = (length * width * slices) / 10000;
      const deductedM3 = (length * width * thickness * slices) / 1000000;

      state.sawings.push({
        id: `saw_${Date.now()}`,
        date: document.getElementById('sawDate').value || todayISO(),
        orderNumber: document.getElementById('sawOrderNumber').value.trim(),
        blockNumber: document.getElementById('sawBlockNumber').value.trim(),
        craftsman: document.getElementById('sawCraftsman').value.trim(),
        length,
        width,
        thickness,
        slices,
        m2,
        deductedM3,
        edgingCraftsman: document.getElementById('sawEdgingCraftsman').value.trim(),
        status: 'لم يتم أدد'
      });
      saveState();
      renderTables();
      e.target.reset();
      document.getElementById('sawDate').value = todayISO();
      document.getElementById('sawThickness').value = '2';
      showToast('تم تسجيل النشر محلياً');
    });

    document.getElementById('bridgeForm')?.addEventListener('submit', e => {
      e.preventDefault();
      state.bridges.push({
        id: `br_${Date.now()}`,
        date: document.getElementById('bridgeDate').value || todayISO(),
        machine: document.getElementById('bridgeMachine').value.trim(),
        operator: document.getElementById('bridgeOperator').value.trim(),
        total: Number(document.getElementById('bridgeTotal').value) || 0,
        notes: document.getElementById('bridgeNotes').value.trim()
      });
      saveState();
      renderTables();
      e.target.reset();
      document.getElementById('bridgeDate').value = todayISO();
      showToast('تم حفظ وردية الفرايز محلياً');
    });

    document.addEventListener('click', e => {
      const t = e.target;
      if (t.dataset.delBlock) {
        state.blocks = state.blocks.filter(b => b.id !== t.dataset.delBlock);
        saveState();
        renderTables();
      } else if (t.dataset.delSaw) {
        state.sawings = state.sawings.filter(s => s.id !== t.dataset.delSaw);
        saveState();
        renderTables();
      } else if (t.dataset.toggleEdge) {
        const rec = state.sawings.find(s => s.id === t.dataset.toggleEdge);
        if (rec) {
          rec.status = rec.status === 'تم الأدد' ? 'لم يتم أدد' : 'تم الأدد';
          saveState();
          renderTables();
        }
      } else if (t.dataset.delBridge) {
        state.bridges = state.bridges.filter(b => b.id !== t.dataset.delBridge);
        saveState();
        renderTables();
      }
    });

    document.getElementById('btnSyncSheet')?.addEventListener('click', pushOnlyToSheet);
    document.getElementById('btnSyncSheetMobile')?.addEventListener('click', pushOnlyToSheet);

    document.getElementById('btnExportCSV')?.addEventListener('click', () => {
      if (state.activeDept === 'bridge-dept') {
        downloadCSV('bridge_shifts.csv', [
          ['التاريخ', 'الفريزة', 'الفني', 'الإجمالي', 'ملاحظات'],
          ...state.bridges.map(b => [b.date, b.machine, b.operator, b.total, b.notes])
        ]);
      } else {
        downloadCSV('blocks_stock.csv', [
          ['التاريخ', 'رقم البلوك', 'المحجر', 'الخامة', 'الطول', 'العرض', 'الارتفاع', 'م³'],
          ...state.blocks.map(b => [b.date, b.blockNumber, b.quarry, b.material, b.length, b.width, b.height, b.m3])
        ]);
      }
      showToast('تم تصدير ملف CSV');
    });

    document.getElementById('btnPrintCurrent')?.addEventListener('click', () => {
      printElementById(state.activeDept);
    });

    document.getElementById('btnPrintEdging')?.addEventListener('click', () => {
      printElementById('sawing-panel-edging');
    });
  });
})();
