    (function () {
      const STORAGE_KEY = 'modern_stone_sawing_v2';
      const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz0Hw6hU6cYDYzu00YYv66anP2-iXGqwlLRbsBbKkxHK0tqKstV_-8tKsp81_vriGi5nA/exec';

      function getTodayISO() {
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      }

      const DEFAULT_STATE = {
        blocks: [
          {
            id: 'blk_1',
            date: '2026-11-28',
            quarry: 'محجر حلايب',
            length: 280,
            width: 160,
            height: 150,
            m3: 6.720,
            material: 'جرانيت حلايب',
            blockNumber: 'B-101'
          },
          {
            id: 'blk_2',
            date: '2026-11-30',
            quarry: 'محجر أسوان',
            length: 260,
            width: 150,
            height: 140,
            m3: 5.460,
            material: 'جرانيت أحمر أسواني',
            blockNumber: 'B-102'
          },
          {
            id: 'blk_3',
            date: '2026-12-01',
            quarry: 'محجر البحر الأحمر',
            length: 300,
            width: 170,
            height: 145,
            m3: 7.395,
            material: 'جرانيت جندولا',
            blockNumber: 'B-103'
          }
        ],
        sawings: [
          {
            id: 'saw_1',
            orderNumber: 'ORD-101',
            date: '2026-12-01',
            craftsman: 'محمد حسن',
            supervisor: 'م. طارق عبد الله',
            blockNumber: 'B-101',
            material: 'جرانيت حلايب',
            length: 280,
            width: 160,
            thickness: 2,
            slices: 25,
            m2: 112.00,
            notes: 'جودة نشر ممتازة',
            edgingCraftsman: 'خالد محمود',
            status: 'تم أدد'
          },
          {
            id: 'saw_2',
            orderNumber: 'ORD-102',
            date: '2026-12-02',
            craftsman: 'أحمد إبراهيم',
            supervisor: 'م. طارق عبد الله',
            blockNumber: 'B-101',
            material: 'جرانيت حلايب',
            length: 280,
            width: 160,
            thickness: 3,
            slices: 18,
            m2: 80.64,
            notes: 'شرائح درج',
            edgingCraftsman: 'مصطفى كامل',
            status: 'لم يتم أدد'
          },
          {
            id: 'saw_3',
            orderNumber: 'ORD-103',
            date: '2026-12-02',
            craftsman: 'محمود سيد',
            supervisor: 'م. كريم فؤاد',
            blockNumber: 'B-102',
            material: 'جرانيت أحمر أسواني',
            length: 260,
            width: 150,
            thickness: 2,
            slices: 30,
            m2: 117.00,
            notes: 'تسليم فوري',
            edgingCraftsman: 'خالد محمود',
            status: 'تم أدد'
          }
        ]
      };

      let state = loadState();
      let activeTab = 'entry';
      let pendingDelete = null;

      function loadState() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.blocks) && Array.isArray(parsed.sawings)) {
              return parsed;
            }
          }
        } catch (e) {
          // ignore storage errors in restricted environments
        }
        return JSON.parse(JSON.stringify(DEFAULT_STATE));
      }

      function saveState() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
          // ignore storage errors
        }
      }

      function setSyncBadge(text, ok = true) {
        const el = document.getElementById('syncStatusBadge');
        if (!el) return;
        el.className = ok
          ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900/50 text-emerald-200 text-xs font-semibold border border-emerald-700/50'
          : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-900/50 text-amber-200 text-xs font-semibold border border-amber-700/50';
        el.innerHTML = `<span class="w-2 h-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}"></span><span>${text}</span>`;
      }

      async function syncFromSheet(silent = false) {
        setSyncBadge('جاري المزامنة...', true);
        try {
          const res = await fetch(`${APPS_SCRIPT_URL}?action=getData`);
          const json = await res.json();
          if (json && json.ok && json.data) {
            state.blocks = (json.data.blocks || []).map((b, i) => ({
              id: `blk_${b.rowNumber || i}`,
              rowNumber: b.rowNumber,
              date: b.date,
              quarry: b.quarry,
              length: b.length,
              width: b.width,
              height: b.height,
              m3: (Number(b.m3) > 1000 && b.length && b.width && b.height) ? ((Number(b.length) * Number(b.width) * Number(b.height)) / 1000000) : Number(b.m3),
              material: b.material,
              blockNumber: b.blockNumber
            }));
            state.sawings = (json.data.sawings || []).map((sw, i) => ({
              id: `saw_${sw.rowNumber || i}`,
              rowNumber: sw.rowNumber,
              date: sw.date,
              craftsman: sw.craftsman,
              supervisor: sw.supervisor,
              blockNumber: sw.blockNumber,
              material: sw.material,
              length: sw.length,
              width: sw.width,
              thickness: sw.thickness,
              slices: sw.slices,
              m2: sw.m2,
              notes: sw.notes,
              edgingCraftsman: sw.edgingCraftsman,
              status: sw.status
            }));
            saveState();
            renderAll();
            setSyncBadge('متصل بجوجل شيت', true);
            if (!silent) showToast('تمت المزامنة مع جوجل شيت بنجاح');
          }
        } catch (err) {
          setSyncBadge('وضع محلي (بدون اتصال)', false);
          if (!silent) showToast('تعذر الاتصال بجوجل شيت، يتم العمل بالنسخة المحلية', 'error');
        }
      }

      async function postToSheet(payload) {
        setSyncBadge('جاري الحفظ في الشيت...', true);
        try {
          const res = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          });
          const json = await res.json();
          if (json && json.ok && json.data) {
            await syncFromSheet(true);
          } else {
            setSyncBadge('متصل بجوجل شيت', true);
          }
        } catch (err) {
          setSyncBadge('وضع محلي (حفظ مؤقت)', false);
        }
      }

      function showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        const colors = type === 'error'
          ? 'bg-rose-600 text-white'
          : type === 'purple'
            ? 'bg-purple-700 text-white'
            : 'bg-slate-900 text-white';
        toast.className = `${colors} px-4 py-3 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 pointer-events-auto animate-card-in`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
          toast.remove();
        }, 3200);
      }

      function calcSawingDeductedM3(item) {
        const m2 = Number(item.m2) || 0;
        const thicknessCm = Number(item.thickness) || 0;
        return m2 * (thicknessCm / 100);
      }

      function calcEdgingDims(item) {
        const lenCm = Math.max(0, (Number(item.length) || 0) - 20);
        const widCm = Number(item.width) || 0;
        const slices = Number(item.slices) || 0;
        const m2 = (lenCm / 100) * (widCm / 100) * slices;
        return { lenCm, widCm, m2 };
      }

      function normalizeBlockNum(str) {
        return String(str || '').trim().toUpperCase();
      }

      function getBlockStats(blockNumber) {
        const norm = normalizeBlockNum(blockNumber);
        const block = state.blocks.find(b => normalizeBlockNum(b.blockNumber) === norm);
        if (!block) return null;

        const cuts = state.sawings.filter(s => normalizeBlockNum(s.blockNumber) === norm);
        const cutsCount = cuts.length;
        const usedM3 = cuts.reduce((sum, s) => sum + calcSawingDeductedM3(s), 0);
        const originalM3 = Number(block.m3) || 0;
        const remainingM3 = Math.max(0, originalM3 - usedM3);
        const remainingPct = originalM3 > 0 ? Math.max(0, Math.min(100, (remainingM3 / originalM3) * 100)) : 0;

        let statusKey = 'available';
        let statusLabel = 'متاح';
        if (remainingM3 <= 0.01) {
          statusKey = 'empty';
          statusLabel = 'منتهي';
        } else if (remainingPct <= 25) {
          statusKey = 'low';
          statusLabel = 'قارب على النفاد';
        }

        return {
          block,
          cutsCount,
          usedM3,
          originalM3,
          remainingM3,
          remainingPct,
          statusKey,
          statusLabel
        };
      }

      function escapeHtml(str) {
        return String(str ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      // ==================== TAB SWITCHING ====================
      function closeMobileSidebar() {
        const sb = document.getElementById('appSidebar');
        const bd = document.getElementById('sidebarBackdrop');
        if (sb) sb.classList.add('translate-x-full');
        if (bd) bd.classList.add('hidden');
      }

      function openMobileSidebar() {
        const sb = document.getElementById('appSidebar');
        const bd = document.getElementById('sidebarBackdrop');
        if (sb) sb.classList.remove('translate-x-full');
        if (bd) bd.classList.remove('hidden');
      }

      function switchTab(tabName) {
        activeTab = tabName;
        document.querySelectorAll('.tab-btn').forEach(btn => {
          const isMatch = btn.dataset.tab === tabName;
          btn.classList.toggle('tab-active', isMatch);
          btn.classList.toggle('text-slate-300', !isMatch);
          btn.classList.toggle('hover:bg-slate-800', !isMatch);
          btn.classList.toggle('hover:text-white', !isMatch);
        });
        document.querySelectorAll('.tab-panel').forEach(panel => {
          panel.classList.toggle('hidden', panel.id !== `panel-${tabName}`);
        });
        closeMobileSidebar();
        if (tabName === 'sawing') {
          updatePurpleCard();
        }
      }

      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      });

      // ==================== KPI & SUGGESTIONS ====================
      function renderKPIs() {
        const totalBlocks = state.blocks.length;
        const totalOrigVol = state.blocks.reduce((sum, b) => sum + (Number(b.m3) || 0), 0);
        const totalUsedVol = state.sawings.reduce((sum, s) => sum + calcSawingDeductedM3(s), 0);
        const totalRemVol = Math.max(0, totalOrigVol - totalUsedVol);

        const totalSawingM2 = state.sawings.reduce((sum, s) => sum + (Number(s.m2) || 0), 0);
        const edgedItems = state.sawings.filter(s => s.status === 'تم أدد');
        const totalEdgingM2 = edgedItems.reduce((sum, s) => sum + calcEdgingDims(s).m2, 0);
        const totalEdgingSlices = edgedItems.reduce((sum, s) => sum + (Number(s.slices) || 0), 0);

        document.getElementById('kpiTotalBlocks').textContent = totalBlocks;
        document.getElementById('kpiTotalBlocksVol').textContent = `${totalOrigVol.toFixed(2)} م³ أصلي`;
        document.getElementById('kpiRemainingVol').textContent = `${totalRemVol.toFixed(2)} م³`;
        document.getElementById('kpiTotalCuts').textContent = `${state.sawings.length} قلبة منفذة`;
        document.getElementById('kpiSawingM2').textContent = `${totalSawingM2.toFixed(2)} م²`;
        document.getElementById('kpiSawingCount').textContent = `${state.sawings.length} عملية نشر`;
        document.getElementById('kpiEdgingM2').textContent = `${totalEdgingM2.toFixed(2)} م²`;
        document.getElementById('kpiEdgingCount').textContent = `${totalEdgingSlices} شريحة جاهزة`;
        document.getElementById('edgingTabBadge').textContent = edgedItems.length;
        const archivedCount = state.blocks.map(b => getBlockStats(b.blockNumber)).filter(x => x && x.statusKey === 'empty').length;
        document.getElementById('archiveTabBadge').textContent = archivedCount;
        document.getElementById('archiveTotalCount').textContent = archivedCount;

        document.getElementById('edgingTotalSlices').textContent = totalEdgingSlices;
        document.getElementById('edgingTotalArea').textContent = `${totalEdgingM2.toFixed(2)} م²`;

        // Update block number datalist
        const dl = document.getElementById('blockNumberSuggestions');
        dl.innerHTML = state.blocks
          .map(b => `<option value="${escapeHtml(b.blockNumber)}">${escapeHtml(b.material)} - ${escapeHtml(b.quarry)}</option>`)
          .join('');
      }

      // ==================== TAB 1: BLOCK ENTRY ====================
      const blockLengthInput = document.getElementById('blockLength');
      const blockWidthInput = document.getElementById('blockWidth');
      const blockHeightInput = document.getElementById('blockHeight');
      const blockM3Input = document.getElementById('blockM3');

      function autoCalcBlockM3() {
        const l = parseFloat(blockLengthInput.value) || 0;
        const w = parseFloat(blockWidthInput.value) || 0;
        const h = parseFloat(blockHeightInput.value) || 0;
        if (l > 0 && w > 0 && h > 0) {
          blockM3Input.value = ((l * w * h) / 1000000).toFixed(3);
        } else {
          blockM3Input.value = '';
        }
      }
      [blockLengthInput, blockWidthInput, blockHeightInput].forEach(el => {
        el.addEventListener('input', autoCalcBlockM3);
      });

      function resetBlockForm() {
        document.getElementById('blockForm').reset();
        document.getElementById('blockEditId').value = '';
        document.getElementById('blockDate').value = getTodayISO();
        document.getElementById('entryFormModeBadge').classList.add('hidden');
        document.getElementById('btnCancelBlockEdit').classList.add('hidden');
        document.getElementById('btnSaveBlock').querySelector('span').textContent = 'حفظ البلوك في الدخول والمخزون';
      }

      document.getElementById('btnCancelBlockEdit').addEventListener('click', resetBlockForm);

      document.getElementById('blockForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const editId = document.getElementById('blockEditId').value;
        const blockNumber = document.getElementById('blockNumber').value.trim();
        const norm = normalizeBlockNum(blockNumber);

        const duplicate = state.blocks.find(b => normalizeBlockNum(b.blockNumber) === norm && b.id !== editId);
        if (duplicate) {
          showToast(`رقم البلوك "${blockNumber}" مسجل بالفعل!`, 'error');
          return;
        }

        const record = {
          id: editId || `blk_${Date.now()}`,
          date: document.getElementById('blockDate').value,
          quarry: document.getElementById('blockQuarry').value.trim(),
          length: parseFloat(blockLengthInput.value) || 0,
          width: parseFloat(blockWidthInput.value) || 0,
          height: parseFloat(blockHeightInput.value) || 0,
          m3: parseFloat(blockM3Input.value) || 0,
          material: document.getElementById('blockMaterial').value.trim(),
          blockNumber
        };

        if (editId) {
          const idx = state.blocks.findIndex(b => b.id === editId);
          if (idx !== -1) state.blocks[idx] = record;
          showToast(`تم تحديث بيانات البلوك ${blockNumber}`);
        } else {
          state.blocks.unshift(record);
          showToast(`تم تسجيل دخول البلوك ${blockNumber} وإضافته للمخزون`);
        }

        if (editId) {
          const existing = state.blocks.find(b => b.id === editId);
          if (existing && existing.rowNumber) record.rowNumber = existing.rowNumber;
        }
        saveState();
        resetBlockForm();
        renderAll();
        postToSheet({ action: 'saveBlock', record });
      });

      function renderEntryTable() {
        const q = document.getElementById('searchEntry').value.trim().toLowerCase();
        const tbody = document.getElementById('entryTableBody');
        const rows = state.blocks.filter(b =>
          !q ||
          b.blockNumber.toLowerCase().includes(q) ||
          b.material.toLowerCase().includes(q) ||
          b.quarry.toLowerCase().includes(q)
        );

        if (rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-8 text-center text-slate-400 text-xs">لا توجد بلوكات مطابقة للبحث</td></tr>`;
          return;
        }

        tbody.innerHTML = rows.map(b => `
          <tr class="hover:bg-slate-50/80 transition">
            <td class="px-4 py-3 text-slate-600">${escapeHtml(b.date)}</td>
            <td class="px-4 py-3 font-extrabold text-purple-700">${escapeHtml(b.blockNumber)}</td>
            <td class="px-4 py-3 text-slate-700">${escapeHtml(b.quarry)}</td>
            <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(b.material)}</td>
            <td class="px-4 py-3">${Number(b.length).toFixed(0)}</td>
            <td class="px-4 py-3">${Number(b.width).toFixed(0)}</td>
            <td class="px-4 py-3">${Number(b.height).toFixed(0)}</td>
            <td class="px-4 py-3 font-extrabold text-slate-900">${Number(b.m3).toFixed(3)} م³</td>
            <td class="px-4 py-3 text-center">
              <div class="inline-flex items-center gap-1">
                <button type="button" data-action="edit-block" data-id="${escapeHtml(b.id)}" class="p-1.5 rounded-lg text-slate-500 hover:text-purple-700 hover:bg-purple-50 transition cursor-pointer" title="تعديل">
                  <i data-lucide="pencil" class="w-4 h-4"></i>
                </button>
                <button type="button" data-action="delete-block" data-id="${escapeHtml(b.id)}" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer" title="حذف">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            </td>
          </tr>
        `).join('');
      }

      document.getElementById('searchEntry').addEventListener('input', renderEntryTable);

      // ==================== TAB 2: INVENTORY ====================
      function renderInventoryTable() {
        const q = document.getElementById('searchInventory').value.trim().toLowerCase();
        const statusFilter = document.getElementById('filterInventoryStatus').value;
        const tbody = document.getElementById('inventoryTableBody');

        const enriched = state.blocks.map(b => getBlockStats(b.blockNumber)).filter(Boolean);
        const filtered = enriched.filter(item => {
          if (item.statusKey === 'empty') return false;
          const matchesQ = !q ||
            item.block.blockNumber.toLowerCase().includes(q) ||
            item.block.material.toLowerCase().includes(q) ||
            item.block.quarry.toLowerCase().includes(q);
          const matchesStatus = statusFilter === 'all' || item.statusKey === statusFilter;
          return matchesQ && matchesStatus;
        });

        if (filtered.length === 0) {
          tbody.innerHTML = `<tr><td colspan="10" class="px-4 py-8 text-center text-slate-400 text-xs">لا توجد بلوكات مطابقة في المخزون</td></tr>`;
          return;
        }

        tbody.innerHTML = filtered.map(({ block, cutsCount, usedM3, originalM3, remainingM3, remainingPct, statusKey, statusLabel }) => {
          const badgeClass = statusKey === 'empty'
            ? 'bg-rose-100 text-rose-700'
            : statusKey === 'low'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-emerald-100 text-emerald-700';

          return `
            <tr class="hover:bg-slate-50/80 transition">
              <td class="px-4 py-3 text-slate-600">${escapeHtml(block.date)}</td>
              <td class="px-4 py-3">
                <button type="button" data-action="go-sawing-block" data-block="${escapeHtml(block.blockNumber)}" class="font-extrabold text-purple-700 hover:underline cursor-pointer">
                  ${escapeHtml(block.blockNumber)}
                </button>
              </td>
              <td class="px-4 py-3 text-slate-700">${escapeHtml(block.quarry)}</td>
              <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(block.material)}</td>
              <td class="px-4 py-3 text-xs text-slate-600">${Number(block.length).toFixed(0)} × ${Number(block.width).toFixed(0)} × ${Number(block.height).toFixed(0)} سم</td>
              <td class="px-4 py-3 font-bold text-slate-800">${originalM3.toFixed(3)} م³</td>
              <td class="px-4 py-3 text-center">
                <span class="inline-flex items-center justify-center min-w-[2rem] px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold text-xs">
                  ${cutsCount}
                </span>
              </td>
              <td class="px-4 py-3 font-bold text-amber-700">-${usedM3.toFixed(3)} م³</td>
              <td class="px-4 py-3">
                <div class="flex flex-col gap-1 min-w-[90px]">
                  <span class="font-extrabold text-emerald-700">${remainingM3.toFixed(3)} م³</span>
                  <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-500 rounded-full" style="width: ${remainingPct.toFixed(0)}%"></div>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3">
                <span class="px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}">${statusLabel}</span>
              </td>
            </tr>
          `;
        }).join('');
      }

      document.getElementById('searchInventory').addEventListener('input', renderInventoryTable);
      document.getElementById('filterInventoryStatus').addEventListener('change', renderInventoryTable);

      function renderArchiveTable() {
        const q = document.getElementById('searchArchive').value.trim().toLowerCase();
        const tbody = document.getElementById('archiveTableBody');
        const archived = state.blocks
          .map(b => getBlockStats(b.blockNumber))
          .filter(item => item && item.statusKey === 'empty')
          .filter(item => !q ||
            item.block.blockNumber.toLowerCase().includes(q) ||
            item.block.material.toLowerCase().includes(q) ||
            item.block.quarry.toLowerCase().includes(q)
          );

        if (archived.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-8 text-center text-slate-400 text-xs">لا توجد بلوكات منتهية في الأرشيف حالياً</td></tr>`;
          return;
        }

        tbody.innerHTML = archived.map(({ block, cutsCount, usedM3, originalM3 }) => `
          <tr class="hover:bg-rose-50/40 transition">
            <td class="px-4 py-3 text-slate-600">${escapeHtml(block.date)}</td>
            <td class="px-4 py-3 font-extrabold text-purple-700">${escapeHtml(block.blockNumber)}</td>
            <td class="px-4 py-3 text-slate-700">${escapeHtml(block.quarry)}</td>
            <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(block.material)}</td>
            <td class="px-4 py-3 text-xs text-slate-600">${Number(block.length).toFixed(0)} × ${Number(block.width).toFixed(0)} × ${Number(block.height).toFixed(0)} سم</td>
            <td class="px-4 py-3 font-bold text-slate-800">${originalM3.toFixed(3)} م³</td>
            <td class="px-4 py-3 text-center">
              <span class="inline-flex items-center justify-center min-w-[2rem] px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold text-xs">${cutsCount}</span>
            </td>
            <td class="px-4 py-3 font-bold text-rose-700">${usedM3.toFixed(3)} م³</td>
            <td class="px-4 py-3"><span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">منتهي (مؤرشف)</span></td>
          </tr>
        `).join('');
      }
      document.getElementById('searchArchive').addEventListener('input', renderArchiveTable);

      // ==================== TAB 3: SAWING & PURPLE CARD ====================
      const sawingBlockNumberInput = document.getElementById('sawingBlockNumber');
      const sawingMaterialInput = document.getElementById('sawingMaterial');
      const sawingLengthInput = document.getElementById('sawingLength');
      const sawingWidthInput = document.getElementById('sawingWidth');
      const sawingThicknessInput = document.getElementById('sawingThickness');
      const sawingSlicesInput = document.getElementById('sawingSlices');
      const sawingM2Input = document.getElementById('sawingM2');

      function autoCalcSawingM2() {
        const l = parseFloat(sawingLengthInput.value) || 0;
        const w = parseFloat(sawingWidthInput.value) || 0;
        const slices = parseFloat(sawingSlicesInput.value) || 0;
        if (l > 0 && w > 0 && slices > 0) {
          sawingM2Input.value = ((l / 100) * (w / 100) * slices).toFixed(2);
        }
        updateLiveCutImpact();
      }

      [sawingLengthInput, sawingWidthInput, sawingSlicesInput, sawingThicknessInput, sawingM2Input].forEach(el => {
        el.addEventListener('input', () => {
          if (el !== sawingM2Input) {
            autoCalcSawingM2();
          } else {
            updateLiveCutImpact();
          }
        });
      });

      function updateLiveCutImpact() {
        const m2 = parseFloat(sawingM2Input.value) || 0;
        const th = parseFloat(sawingThicknessInput.value) || 0;
        const deducted = m2 * (th / 100);
        document.getElementById('sawingPreviewM3').textContent = `${deducted.toFixed(3)} م³`;

        const liveImpactBox = document.getElementById('pcLiveImpact');
        const liveImpactVal = document.getElementById('pcLiveImpactVal');
        if (deducted > 0 && !document.getElementById('purpleCardActive').classList.contains('hidden')) {
          liveImpactBox.classList.remove('hidden');
          liveImpactVal.textContent = `-${deducted.toFixed(3)} م³`;
        } else {
          liveImpactBox.classList.add('hidden');
        }
      }

      function updatePurpleCard(autoFillFields = false) {
        const val = sawingBlockNumberInput.value.trim();
        const emptyCard = document.getElementById('purpleCardEmpty');
        const activeCard = document.getElementById('purpleCardActive');
        const notFoundCard = document.getElementById('purpleCardNotFound');

        if (!val) {
          emptyCard.classList.remove('hidden');
          activeCard.classList.add('hidden');
          notFoundCard.classList.add('hidden');
          return;
        }

        const stats = getBlockStats(val);
        if (!stats) {
          emptyCard.classList.add('hidden');
          activeCard.classList.add('hidden');
          notFoundCard.classList.remove('hidden');
          document.getElementById('pcMissingNumber').textContent = `رقم البلوك "${val}" غير مسجل في دخول البلوكات`;
          return;
        }

        emptyCard.classList.add('hidden');
        notFoundCard.classList.add('hidden');
        activeCard.classList.remove('hidden');

        const { block, cutsCount, usedM3, originalM3, remainingM3, remainingPct, statusLabel } = stats;
        document.getElementById('pcBlockNumber').textContent = block.blockNumber;
        document.getElementById('pcStatusBadge').textContent = statusLabel;
        document.getElementById('pcMaterial').textContent = block.material;
        document.getElementById('pcQuarry').textContent = block.quarry;
        document.getElementById('pcDate').textContent = block.date;
        document.getElementById('pcDimensions').textContent = `${Number(block.length).toFixed(0)} × ${Number(block.width).toFixed(0)} × ${Number(block.height).toFixed(0)} سم م`;
        document.getElementById('pcRemainingPct').textContent = `${remainingPct.toFixed(0)}%`;
        document.getElementById('pcProgressBar').style.width = `${remainingPct.toFixed(0)}%`;
        document.getElementById('pcOriginalM3').textContent = `${originalM3.toFixed(3)} م³`;
        document.getElementById('pcUsedM3').textContent = `${usedM3.toFixed(3)} م³`;
        document.getElementById('pcRemainingM3').textContent = `${remainingM3.toFixed(3)} م³`;
        document.getElementById('pcCutsCount').textContent = cutsCount;

        if (autoFillFields) {
          if (!sawingMaterialInput.value.trim() || sawingMaterialInput.dataset.autofilled === 'true') {
            sawingMaterialInput.value = block.material;
            sawingMaterialInput.dataset.autofilled = 'true';
          }
          if (!sawingLengthInput.value) sawingLengthInput.value = Number(block.length).toFixed(0);
          if (!sawingWidthInput.value) sawingWidthInput.value = Number(block.width).toFixed(0);
          autoCalcSawingM2();
        }
        updateLiveCutImpact();
      }

      sawingBlockNumberInput.addEventListener('input', () => updatePurpleCard(true));
      sawingMaterialInput.addEventListener('input', () => {
        sawingMaterialInput.dataset.autofilled = 'false';
      });

      function resetSawingForm() {
        document.getElementById('sawingForm').reset();
        document.getElementById('sawingEditId').value = '';
        document.getElementById('sawingDate').value = getTodayISO();
        sawingMaterialInput.dataset.autofilled = 'false';
        document.getElementById('sawingFormModeBadge').classList.add('hidden');
        document.getElementById('btnCancelSawingEdit').classList.add('hidden');
        document.getElementById('btnSaveSawing').querySelector('span').textContent = 'حفظ إنتاجية النشر';
        document.getElementById('sawingPreviewM3').textContent = '0.000 م³';
        updatePurpleCard(false);
      }

      document.getElementById('btnCancelSawingEdit').addEventListener('click', resetSawingForm);

      document.getElementById('sawingForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const editId = document.getElementById('sawingEditId').value;
        const status = document.getElementById('sawingStatus').value;
        const blockNumber = sawingBlockNumberInput.value.trim();

        const record = {
          id: editId || `saw_${Date.now()}`,
          orderNumber: document.getElementById('sawingOrderNumber').value.trim(),
          date: document.getElementById('sawingDate').value,
          craftsman: document.getElementById('sawingCraftsman').value.trim(),
          supervisor: document.getElementById('sawingSupervisor').value.trim(),
          blockNumber,
          material: sawingMaterialInput.value.trim(),
          length: parseFloat(sawingLengthInput.value) || 0,
          width: parseFloat(sawingWidthInput.value) || 0,
          thickness: parseFloat(sawingThicknessInput.value) || 0,
          slices: parseInt(sawingSlicesInput.value, 10) || 0,
          m2: parseFloat(sawingM2Input.value) || 0,
          notes: document.getElementById('sawingNotes').value.trim(),
          edgingCraftsman: document.getElementById('sawingEdgingCraftsman').value.trim(),
          status
        };

        if (editId) {
          const idx = state.sawings.findIndex(s => s.id === editId);
          if (idx !== -1) state.sawings[idx] = record;
          showToast(
            status === 'تم أدد'
              ? `تم تعديل النشر وترحيله تلقائياً إلى إنتاجية أدد`
              : `تم تعديل سجل النشر وتحديث مخزون البلوك ${blockNumber}`
          );
        } else {
          state.sawings.unshift(record);
          showToast(
            status === 'تم أدد'
              ? `تم الحفظ وخصم القلبة من البلوك + الترحيل التلقائي إلى إنتاجية أدد`
              : `تم حفظ القلبة للبلوك ${blockNumber} وخصمها من المخزون`,
            'purple'
          );
        }

        if (editId) {
          const existing = state.sawings.find(sw => sw.id === editId);
          if (existing && existing.rowNumber) record.rowNumber = existing.rowNumber;
        }
        saveState();
        resetSawingForm();
        renderAll();
        postToSheet({ action: 'saveSawing', record });
      });

      function renderSawingTable() {
        const q = document.getElementById('searchSawing').value.trim().toLowerCase();
        const statusFilter = document.getElementById('filterSawingStatus').value;
        const tbody = document.getElementById('sawingTableBody');

        const rows = state.sawings.filter(s => {
          const matchesQ = !q ||
            (s.orderNumber || '').toLowerCase().includes(q) ||
            s.blockNumber.toLowerCase().includes(q) ||
            s.craftsman.toLowerCase().includes(q) ||
            s.material.toLowerCase().includes(q) ||
            (s.edgingCraftsman || '').toLowerCase().includes(q);
          const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
          return matchesQ && matchesStatus;
        });

        if (rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="15" class="px-4 py-8 text-center text-slate-400 text-xs">لا توجد سجلات نشر مطابقة</td></tr>`;
          return;
        }

        tbody.innerHTML = rows.map(s => {
          const deductedM3 = calcSawingDeductedM3(s);
          const isEdged = s.status === 'تم أدد';
          return `
            <tr class="hover:bg-slate-50/80 transition">
              <td class="px-3 py-3 text-slate-600">${escapeHtml(s.date)}</td>
              <td class="px-3 py-3 font-semibold text-slate-800">${escapeHtml(s.craftsman)}</td>
              <td class="px-3 py-3 text-slate-600">${escapeHtml(s.supervisor)}</td>
              <td class="px-3 py-3 font-bold text-slate-700">${escapeHtml(s.orderNumber || '—')}</td>
              <td class="px-3 py-3">
                <button type="button" data-action="inspect-block" data-block="${escapeHtml(s.blockNumber)}" class="font-extrabold text-purple-700 hover:underline cursor-pointer" title="عرض تفاصيل البلوك">
                  ${escapeHtml(s.blockNumber)}
                </button>
              </td>
              <td class="px-3 py-3 text-slate-700">${escapeHtml(s.material)}</td>
              <td class="px-3 py-3">${Number(s.length).toFixed(0)}</td>
              <td class="px-3 py-3">${Number(s.width).toFixed(0)}</td>
              <td class="px-3 py-3">${Number(s.thickness)} سم</td>
              <td class="px-3 py-3 font-bold">${Number(s.slices)}</td>
              <td class="px-3 py-3 font-extrabold text-emerald-700">${Number(s.m2).toFixed(2)}</td>
              <td class="px-3 py-3 font-bold text-amber-700">-${deductedM3.toFixed(3)}</td>
              <td class="px-3 py-3 text-slate-700">${escapeHtml(s.edgingCraftsman || '—')}</td>
              <td class="px-3 py-3">
                <select data-action="quick-status" data-id="${escapeHtml(s.id)}" class="px-2.5 py-1 rounded-full text-xs font-extrabold border outline-none cursor-pointer ${isEdged ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-slate-100 text-slate-600 border-slate-300'}">
                  <option value="لم يتم أدد" ${!isEdged ? 'selected' : ''}>لم يتم أدد</option>
                  <option value="تم أدد" ${isEdged ? 'selected' : ''}>تم أدد</option>
                </select>
              </td>
              <td class="px-3 py-3 text-xs text-slate-500 max-w-[160px] truncate" title="${escapeHtml(s.notes)}">${escapeHtml(s.notes || '—')}</td>
              <td class="px-3 py-3 text-center">
                <div class="inline-flex items-center gap-1">
                  <button type="button" data-action="edit-sawing" data-id="${escapeHtml(s.id)}" class="p-1.5 rounded-lg text-slate-500 hover:text-purple-700 hover:bg-purple-50 transition cursor-pointer" title="تعديل">
                    <i data-lucide="pencil" class="w-4 h-4"></i>
                  </button>
                  <button type="button" data-action="delete-sawing" data-id="${escapeHtml(s.id)}" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer" title="حذف">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }

      document.getElementById('searchSawing').addEventListener('input', renderSawingTable);
      document.getElementById('filterSawingStatus').addEventListener('change', renderSawingTable);

      // ==================== TAB 4: EDGING PRODUCTIVITY ====================
      function renderEdgingTable() {
        const q = document.getElementById('searchEdging').value.trim().toLowerCase();
        const tbody = document.getElementById('edgingTableBody');
        const rows = state.sawings.filter(s => {
          if (s.status !== 'تم أدد') return false;
          if (!q) return true;
          return (
            (s.orderNumber || '').toLowerCase().includes(q) ||
            s.blockNumber.toLowerCase().includes(q) ||
            (s.edgingCraftsman || '').toLowerCase().includes(q) ||
            s.craftsman.toLowerCase().includes(q) ||
            s.material.toLowerCase().includes(q)
          );
        });

        if (rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="13" class="px-4 py-10 text-center text-slate-400 text-xs">لا توجد بيانات في إنتاجية أدد حالياً — قم بتغيير الحالة إلى "تم أدد" في قسم إنتاجية نشر للترحيل التلقائي</td></tr>`;
          return;
        }

        tbody.innerHTML = rows.map(s => {
          const ed = calcEdgingDims(s);
          return `
          <tr class="hover:bg-amber-50/40 transition">
            <td class="px-3 py-3 text-slate-600">${escapeHtml(s.date)}</td>
            <td class="px-3 py-3 text-slate-700">${escapeHtml(s.craftsman)}</td>
            <td class="px-3 py-3 text-slate-600">${escapeHtml(s.supervisor)}</td>
            <td class="px-3 py-3 font-bold text-slate-700">${escapeHtml(s.orderNumber || '—')}</td>
            <td class="px-3 py-3 font-extrabold text-purple-700">${escapeHtml(s.blockNumber)}</td>
            <td class="px-3 py-3 font-semibold text-slate-800">${escapeHtml(s.material)}</td>
            <td class="px-3 py-3 font-bold text-purple-800">${ed.lenCm.toFixed(0)} سم</td>
            <td class="px-3 py-3">${ed.widCm.toFixed(0)} سم</td>
            <td class="px-3 py-3">${Number(s.thickness)} سم</td>
            <td class="px-3 py-3 font-bold">${Number(s.slices)}</td>
            <td class="px-3 py-3 font-extrabold text-amber-700">${ed.m2.toFixed(2)} م²</td>
            <td class="px-3 py-3 font-bold text-slate-900">${escapeHtml(s.edgingCraftsman || 'غير محدد')}</td>
            <td class="px-3 py-3">
              <span class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800">تم أدد</span>
            </td>
            <td class="px-3 py-3 text-xs text-slate-500 max-w-[180px] truncate" title="${escapeHtml(s.notes)}">${escapeHtml(s.notes || '—')}</td>
          </tr>
        `;
        }).join('');
      }

      document.getElementById('searchEdging').addEventListener('input', renderEdgingTable);

      // ==================== DELEGATED TABLE ACTIONS ====================
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const id = btn.dataset.id;

        if (action === 'edit-block') {
          const b = state.blocks.find(x => x.id === id);
          if (!b) return;
          document.getElementById('blockEditId').value = b.id;
          document.getElementById('blockDate').value = b.date;
          document.getElementById('blockNumber').value = b.blockNumber;
          document.getElementById('blockQuarry').value = b.quarry;
          document.getElementById('blockMaterial').value = b.material;
          blockLengthInput.value = b.length;
          blockWidthInput.value = b.width;
          blockHeightInput.value = b.height;
          blockM3Input.value = b.m3;
          document.getElementById('entryFormModeBadge').classList.remove('hidden');
          document.getElementById('btnCancelBlockEdit').classList.remove('hidden');
          document.getElementById('btnSaveBlock').querySelector('span').textContent = 'حفظ التعديلات';
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (action === 'delete-block') {
          const b = state.blocks.find(x => x.id === id);
          if (!b) return;
          pendingDelete = { type: 'block', id };
          document.getElementById('confirmModalMsg').textContent = `هل تريد حذف البلوك رقم "${b.blockNumber}"؟`;
          document.getElementById('confirmModal').classList.remove('hidden');
          document.getElementById('confirmModal').classList.add('flex');
        } else if (action === 'edit-sawing') {
          const s = state.sawings.find(x => x.id === id);
          if (!s) return;
          document.getElementById('sawingEditId').value = s.id;
          document.getElementById('sawingOrderNumber').value = s.orderNumber || '';
          document.getElementById('sawingDate').value = s.date;
          document.getElementById('sawingCraftsman').value = s.craftsman;
          document.getElementById('sawingSupervisor').value = s.supervisor;
          sawingBlockNumberInput.value = s.blockNumber;
          sawingMaterialInput.value = s.material;
          sawingMaterialInput.dataset.autofilled = 'false';
          sawingLengthInput.value = s.length;
          sawingWidthInput.value = s.width;
          sawingThicknessInput.value = s.thickness;
          sawingSlicesInput.value = s.slices;
          sawingM2Input.value = s.m2;
          document.getElementById('sawingEdgingCraftsman').value = s.edgingCraftsman || '';
          document.getElementById('sawingStatus').value = s.status;
          document.getElementById('sawingNotes').value = s.notes || '';
          document.getElementById('sawingFormModeBadge').classList.remove('hidden');
          document.getElementById('btnCancelSawingEdit').classList.remove('hidden');
          document.getElementById('btnSaveSawing').querySelector('span').textContent = 'حفظ التعديلات';
          updatePurpleCard(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (action === 'delete-sawing') {
          const s = state.sawings.find(x => x.id === id);
          if (!s) return;
          pendingDelete = { type: 'sawing', id };
          document.getElementById('confirmModalMsg').textContent = `هل تريد حذف سجل النشر للبلوك "${s.blockNumber}"؟ سيتم استرجاع المتر المكعب للمخزون.`;
          document.getElementById('confirmModal').classList.remove('hidden');
          document.getElementById('confirmModal').classList.add('flex');
        } else if (action === 'go-sawing-block' || action === 'inspect-block') {
          const blockNum = btn.dataset.block;
          switchTab('sawing');
          sawingBlockNumberInput.value = blockNum;
          updatePurpleCard(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });

      // Quick inline status change in Sawing table (auto-transfers to Edging!)
      document.addEventListener('change', (e) => {
        const sel = e.target.closest('select[data-action="quick-status"]');
        if (!sel) return;
        const id = sel.dataset.id;
        const item = state.sawings.find(s => s.id === id);
        if (!item) return;
        item.status = sel.value;
        saveState();
        renderAll();
        if (item.rowNumber) {
          postToSheet({ action: 'updateSawingStatus', rowNumber: item.rowNumber, status: sel.value });
        } else {
          postToSheet({ action: 'saveSawing', record: item });
        }
        if (sel.value === 'تم أدد') {
          showToast(`تم ترحيل البلوك ${item.blockNumber} تلقائياً إلى قسم إنتاجية أدد`);
        } else {
          showToast(`تم تحديث حالة البلوك ${item.blockNumber} إلى لم يتم أدد`);
        }
      });

      // Confirm Delete Modal
      function closeDeleteModal() {
        pendingDelete = null;
        document.getElementById('confirmModal').classList.add('hidden');
        document.getElementById('confirmModal').classList.remove('flex');
      }

      document.getElementById('btnCancelDelete').addEventListener('click', closeDeleteModal);
      document.getElementById('btnConfirmDelete').addEventListener('click', () => {
        if (!pendingDelete) return;
        if (pendingDelete.type === 'block') {
          const target = state.blocks.find(b => b.id === pendingDelete.id);
          state.blocks = state.blocks.filter(b => b.id !== pendingDelete.id);
          showToast('تم حذف البلوك بنجاح');
          if (target) postToSheet({ action: 'deleteBlock', blockNumber: target.blockNumber });
        } else if (pendingDelete.type === 'sawing') {
          const target = state.sawings.find(s => s.id === pendingDelete.id);
          state.sawings = state.sawings.filter(s => s.id !== pendingDelete.id);
          showToast('تم حذف سجل النشر واسترجاع الكمية للمخزون');
          if (target && target.rowNumber) postToSheet({ action: 'deleteSawing', rowNumber: target.rowNumber });
        }
        saveState();
        closeDeleteModal();
        renderAll();
      });

      // Reset Demo Data
      document.getElementById('btnResetDemo').addEventListener('click', () => {
        state = JSON.parse(JSON.stringify(DEFAULT_STATE));
        saveState();
        resetBlockForm();
        resetSawingForm();
        renderAll();
        showToast('تمت استعادة البيانات التجريبية بنجاح');
      });

      // Export CSV
      document.getElementById('btnExportAll').addEventListener('click', () => {
        const headers = [
          'القسم', 'التاريخ', 'رقم البلوك', 'المحجر/المشرف', 'الخامة',
          'الطول', 'العرض', 'الارتفاع/السمك', 'عدد الشرائح', 'م2', 'م3', 'صنيعي النشر', 'صنيعي أدد', 'الحالة', 'ملاحظات'
        ];
        const lines = [headers.join(',')];

        state.blocks.forEach(b => {
          lines.push([
            'دخول البلوكات', b.date, b.blockNumber, b.quarry, b.material,
            b.length, b.width, b.height, '', '', b.m3, '', '', '', ''
          ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
        });

        state.sawings.forEach(s => {
          lines.push([
            'إنتاجية نشر', s.date, s.blockNumber, s.supervisor, s.material,
            s.length, s.width, s.thickness, s.slices, s.m2, calcSawingDeductedM3(s).toFixed(3),
            s.craftsman, s.edgingCraftsman || '', s.status, s.notes || ''
          ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
        });

        const csvContent = '\uFEFF' + lines.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `modern_stone_sawing_${getTodayISO()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('تم تصدير ملف CSV بنجاح');
      });

      function renderAll() {
        renderKPIs();
        renderEntryTable();
        renderInventoryTable();
        renderArchiveTable();
        renderSawingTable();
        renderEdgingTable();
        updatePurpleCard(false);
        if (window.lucide) {
          lucide.createIcons();
        }
      }

            // ==================== EDGING PIVOT REPORT (كشف إنتاجية أدد) ====================
      function getFilteredEdgingForReport() {
        const from = document.getElementById('reportDateFrom').value;
        const to = document.getElementById('reportDateTo').value;
        const craftsman = document.getElementById('reportCraftsman').value;

        return state.sawings.filter(s => {
          if (s.status !== 'تم أدد') return false;
          if (from && s.date < from) return false;
          if (to && s.date > to) return false;
          if (craftsman !== 'all' && (s.edgingCraftsman || 'غير محدد') !== craftsman) return false;
          return true;
        });
      }

      function renderEdgingPivotReport() {
        const rows = getFilteredEdgingForReport();
        const tbody = document.getElementById('edgingReportBody');
        const from = document.getElementById('reportDateFrom').value;
        const to = document.getElementById('reportDateTo').value;
        const craftsman = document.getElementById('reportCraftsman').value;

        document.getElementById('reportMetaCraftsman').textContent = `صنيعي أدد: ${craftsman === 'all' ? 'الكل' : craftsman}`;
        document.getElementById('reportMetaPeriod').textContent = (from || to)
          ? `المدة: ${from || 'البداية'} إلى ${to || 'الآن'}`
          : 'المدة: كل التواريخ';

        if (rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">لا توجد بيانات "تم أدد" في المدة المحددة</td></tr>`;
          return;
        }

        // Group by thickness (سمك)
        const groups = new Map();
        rows.forEach(s => {
          const th = Number(s.thickness) || 0;
          if (!groups.has(th)) groups.set(th, []);
          groups.get(th).push(s);
        });

        const sortedThicknesses = Array.from(groups.keys()).sort((a, b) => a - b);
        let html = '';
        let grandSlices = 0;
        let grandM2 = 0;

        sortedThicknesses.forEach(th => {
          const groupRows = groups.get(th).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
          let subSlices = 0;
          let subM2 = 0;

          groupRows.forEach((s, idx) => {
            const ed = calcEdgingDims(s);
            const slices = Number(s.slices) || 0;
            const dayNum = s.date ? s.date.split('-')[2] : '—';
            subSlices += slices;
            subM2 += ed.m2;

            html += `
              <tr class="hover:bg-slate-50">
                ${idx === 0 ? `<td rowspan="${groupRows.length}" class="px-2.5 py-2 font-extrabold text-slate-900 bg-slate-50 border-l border-slate-300 align-middle">${th}</td>` : ''}
                <td class="px-2.5 py-1.5 border-l border-slate-200 font-bold">${escapeHtml(dayNum)}</td>
                <td class="px-2.5 py-1.5 border-l border-slate-200">${escapeHtml(s.material)}</td>
                <td class="px-2.5 py-1.5 border-l border-slate-200 font-extrabold text-purple-800">${escapeHtml(s.blockNumber)}</td>
                <td class="px-2.5 py-1.5 border-l border-slate-200 font-bold">${ed.lenCm.toFixed(0)}</td>
                <td class="px-2.5 py-1.5 border-l border-slate-200">${ed.widCm.toFixed(0)}</td>
                <td class="px-2.5 py-1.5 border-l border-slate-200 font-bold">${slices}</td>
                <td class="px-2.5 py-1.5 font-extrabold text-slate-900">${ed.m2.toFixed(2)}</td>
              </tr>
            `;
          });

          grandSlices += subSlices;
          grandM2 += subM2;

          // Yellow Subtotal Row just like Excel PivotTable!
          html += `
            <tr class="bg-yellow-300 text-slate-950 font-extrabold border-y-2 border-blue-800">
              <td colspan="6" class="px-3 py-2 text-right border-l border-blue-800">إجمالي سمك ${th} (${th} Total)</td>
              <td class="px-2.5 py-2 border-l border-blue-800">${subSlices}</td>
              <td class="px-2.5 py-2">${subM2.toFixed(2)}</td>
            </tr>
          `;
        });

        // Grand Total Row
        html += `
          <tr class="bg-slate-900 text-white font-extrabold">
            <td colspan="6" class="px-3 py-2.5 text-right border-l border-slate-700">الإجمالي العام</td>
            <td class="px-2.5 py-2.5 border-l border-slate-700">${grandSlices}</td>
            <td class="px-2.5 py-2.5 text-amber-300">${grandM2.toFixed(2)}</td>
          </tr>
        `;

        tbody.innerHTML = html;
      }

      function openEdgingReportModal() {
        const select = document.getElementById('reportCraftsman');
        const names = Array.from(new Set(
          state.sawings.filter(s => s.status === 'تم أدد').map(s => s.edgingCraftsman || 'غير محدد')
        ));
        select.innerHTML = '<option value="all">الكل</option>' +
          names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

        // Default to current month range
        const today = getTodayISO();
        const monthStart = today.slice(0, 8) + '01';
        if (!document.getElementById('reportDateFrom').value) document.getElementById('reportDateFrom').value = monthStart;
        if (!document.getElementById('reportDateTo').value) document.getElementById('reportDateTo').value = today;

        renderEdgingPivotReport();
        const modal = document.getElementById('edgingReportModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }

      document.getElementById('btnOpenEdgingReport').addEventListener('click', openEdgingReportModal);
      document.getElementById('btnCloseReportModal').addEventListener('click', () => {
        const modal = document.getElementById('edgingReportModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      });
      document.getElementById('btnGenerateReport').addEventListener('click', renderEdgingPivotReport);
      document.getElementById('btnPrintReport').addEventListener('click', () => window.print());
      document.getElementById('btnDownloadReportPDF').addEventListener('click', () => {
        const rows = getFilteredEdgingForReport();
        if (rows.length === 0) {
          showToast('لا توجد بيانات لتحميلها في هذه المدة', 'error');
          return;
        }
        const element = document.getElementById('edgingReportPrintArea');
        if (window.html2pdf) {
          showToast('جاري تجهيز ملف PDF...', 'purple');
          const opt = {
            margin: 8,
            filename: `تقرير_أدد_${getTodayISO()}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
          };
          window.html2pdf().set(opt).from(element).save();
        } else {
          window.print();
        }
      });
      document.getElementById('btnExportReportCSV').addEventListener('click', () => {
        const rows = getFilteredEdgingForReport();
        if (rows.length === 0) {
          showToast('لا توجد بيانات لتصديرها في هذه المدة', 'error');
          return;
        }
        const headers = ['سمك', 'اليوم', 'التاريخ', 'الخامة', 'رقم البلوك', 'طول (-20 سم)', 'عرض', 'عدد الشرائح', 'م2', 'صنيعي أدد'];
        const lines = [headers.join(',')];
        rows.slice().sort((a, b) => (Number(a.thickness) - Number(b.thickness))).forEach(s => {
          const ed = calcEdgingDims(s);
          const dayNum = s.date ? s.date.split('-')[2] : '';
          lines.push([
            s.thickness, dayNum, s.date, s.material, s.blockNumber,
            ed.lenCm.toFixed(0), ed.widCm.toFixed(0), s.slices, ed.m2.toFixed(2), s.edgingCraftsman || ''
          ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
        });
        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `edging_report_${getTodayISO()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('تم تصدير كشف إنتاجية أدد بنجاح');
      });

document.getElementById('btnSyncSheet').addEventListener('click', () => syncFromSheet(false));
      document.getElementById('btnSyncSheetMobile').addEventListener('click', () => syncFromSheet(false));
      document.getElementById('btnOpenSidebar').addEventListener('click', openMobileSidebar);
      document.getElementById('btnCloseSidebar').addEventListener('click', closeMobileSidebar);
      document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

      // Init defaults
      document.getElementById('blockDate').value = getTodayISO();
      document.getElementById('sawingDate').value = getTodayISO();
      renderAll();
      syncFromSheet(true);
    })();
  
