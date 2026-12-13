'use strict';
(() => {
  const STORAGE_KEY = 'portfolioTpSimulator_v1';
  const ASSETS = ['BTC', 'ETH', 'XAU'];
  const DEFAULT_TPS = [
    { deviation: 5, closePercent: 50 },
    { deviation: 10, closePercent: 30 },
    { deviation: 15, closePercent: 20 }
  ];
  const MAX_TP_LEVELS = 3;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const money = value => number(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const qty = value => number(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 8 });
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `p-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const makeDefaultAssetTp = asset => DEFAULT_TPS.map((tp, index) => ({ id: `${asset.toLowerCase()}-tp-${index + 1}`, ...tp }));

  function freshState() {
    return {
      settings: { initialBalance: 2000, leverage: 3 },
      assetPrices: { BTC: 0, ETH: 0, XAU: 0 },
      assetTpConfigs: Object.fromEntries(ASSETS.map(asset => [asset, makeDefaultAssetTp(asset)])),
      positions: []
    };
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return freshState();
      const state = freshState();
      state.settings = { ...state.settings, ...(saved.settings || {}) };
      state.assetPrices = { ...state.assetPrices, ...(saved.assetPrices || {}) };
      const oldPositions = Array.isArray(saved.positions) ? saved.positions : [];

      ASSETS.forEach(asset => {
        const assetPositions = oldPositions.filter(position => position.asset === asset);
        const savedConfig = saved.assetTpConfigs && Array.isArray(saved.assetTpConfigs[asset])
          ? saved.assetTpConfigs[asset].slice(0, MAX_TP_LEVELS) : null;
        if (savedConfig) {
          state.assetTpConfigs[asset] = savedConfig.map((tp, index) => ({
            id: tp.id || `${asset.toLowerCase()}-tp-${index + 1}`,
            deviation: number(tp.deviation),
            closePercent: number(tp.closePercent)
          }));
        } else if (assetPositions.length) {
          const maxLevels = Math.min(MAX_TP_LEVELS, Math.max(...assetPositions.map(position => Array.isArray(position.tpLevels) ? position.tpLevels.length : 0), 0));
          const source = assetPositions.find(position => Array.isArray(position.tpLevels) && position.tpLevels.length) || {};
          state.assetTpConfigs[asset] = Array.from({ length: maxLevels }, (_, index) => {
            const tp = source.tpLevels[index] || assetPositions.map(position => position.tpLevels?.[index]).find(Boolean) || DEFAULT_TPS[index];
            return { id: `${asset.toLowerCase()}-tp-${index + 1}`, deviation: number(tp.deviation), closePercent: number(tp.closePercent) };
          });
          if (!state.assetTpConfigs[asset].length) state.assetTpConfigs[asset] = makeDefaultAssetTp(asset);
        }
      });

      state.positions = oldPositions.map(position => {
        const asset = ASSETS.includes(position.asset) ? position.asset : 'BTC';
        const oldLevels = Array.isArray(position.tpLevels) ? position.tpLevels : [];
        const configs = state.assetTpConfigs[asset];
        const oldIdToIndex = new Map(oldLevels.map((tp, index) => [tp.id, index]));
        const tpLevels = configs.map((config, index) => ({
          id: config.id,
          status: oldLevels[index]?.status === 'FILLED' ? 'FILLED' : 'PENDING'
        }));
        const filledRecords = Array.isArray(position.filledRecords) ? position.filledRecords.map(record => {
          const oldIndex = oldIdToIndex.get(record.tpId);
          return { ...record, tpId: oldIndex !== undefined && configs[oldIndex] ? configs[oldIndex].id : record.tpId };
        }) : [];
        return {
          id: position.id || uid(), asset,
          direction: position.direction === 'SHORT' ? 'SHORT' : 'LONG',
          entryPrice: number(position.entryPrice),
          initialVolume: number(position.initialVolume),
          tpLevels,
          filledRecords
        };
      });
      return state;
    } catch (error) {
      console.warn('Portfolio data could not be loaded.', error);
      return freshState();
    }
  }

  let state = loadState();
  const persist = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const assetTp = asset => state.assetTpConfigs[asset] || [];
  const initialQty = position => position.entryPrice > 0 ? position.initialVolume / position.entryPrice : 0;
  const filledQty = position => position.filledRecords.reduce((sum, record) => sum + number(record.closeQuantity), 0);
  const remainingQty = position => Math.max(0, initialQty(position) - filledQty(position));
  const realized = position => position.filledRecords.reduce((sum, record) => sum + number(record.pnl), 0);
  const tpConfig = (position, tpState) => assetTp(position.asset).find(tp => tp.id === tpState.id);
  const tpPrice = (position, tp) => position.direction === 'LONG'
    ? position.entryPrice * (1 + tp.deviation / 100)
    : position.entryPrice * (1 - tp.deviation / 100);
  const tpCloseQty = (position, tp) => initialQty(position) * tp.closePercent / 100;
  const currentPrice = asset => number(state.assetPrices[asset]);
  const markForExposure = position => currentPrice(position.asset) > 0 ? currentPrice(position.asset) : position.entryPrice;
  const remainingVolume = position => remainingQty(position) * markForExposure(position);
  const unrealized = position => {
    const mark = currentPrice(position.asset);
    if (mark <= 0 || remainingQty(position) <= 0) return null;
    return position.direction === 'LONG'
      ? remainingQty(position) * (mark - position.entryPrice)
      : remainingQty(position) * (position.entryPrice - mark);
  };
  const allRealized = () => state.positions.reduce((sum, position) => sum + realized(position), 0);
  const allUnrealized = () => {
    const openPositions = state.positions.filter(position => remainingQty(position) > 1e-12);
    if (openPositions.some(position => currentPrice(position.asset) <= 0)) return null;
    return openPositions.reduce((sum, position) => sum + (unrealized(position) ?? 0), 0);
  };
  const totalRemainingVolume = () => state.positions.reduce((sum, position) => sum + remainingVolume(position), 0);
  const usedMargin = () => totalRemainingVolume() / Math.max(1, number(state.settings.leverage));
  const maxNotional = () => number(state.settings.initialBalance) * number(state.settings.leverage);
  const showFeedback = (message, type = 'success') => {
    const box = $('#positionFeedback');
    box.textContent = message;
    box.className = `status ${type}`;
    box.hidden = false;
  };

  function renderConfiguration() {
    $('#initialBalance').value = state.settings.initialBalance;
    $('#leverage').value = state.settings.leverage;
    $('#maxPositionVolume').textContent = money(maxNotional());
    $('#maxUsedMargin').textContent = money(state.settings.initialBalance);
    $('#assetPrices').innerHTML = ASSETS.map(asset => {
      const configs = assetTp(asset);
      return `<article class="asset-config-card">
        <div class="asset-config-head"><h3>${asset}</h3><div class="asset-price-field"><label for="price-${asset}">${asset}</label><input id="price-${asset}" data-asset-price="${asset}" type="number" min="0" step="any" value="${number(state.assetPrices[asset]) || ''}"></div></div>
        <table class="asset-tp-config"><thead><tr><th>TP</th><th>Deviation (%)</th><th>Close (%)</th><th></th></tr></thead><tbody>
          ${configs.map((tp, index) => {
            const locked = state.positions.some(position => position.asset === asset && position.tpLevels.some(level => level.id === tp.id && level.status === 'FILLED'));
            return `<tr data-asset="${asset}" data-config-tp-id="${escapeHtml(tp.id)}"><td>TP${index + 1}</td>
              <td><input aria-label="${asset} TP${index + 1} Deviation" data-asset-tp-field="deviation" type="number" min="0.01" step="any" value="${tp.deviation}" ${locked ? 'disabled' : ''}></td>
              <td><input aria-label="${asset} TP${index + 1} Close" data-asset-tp-field="closePercent" type="number" min="0" max="100" step="any" value="${tp.closePercent}" ${locked ? 'disabled' : ''}></td>
              <td><button class="secondary compact-action" type="button" data-remove-asset-tp ${locked ? 'disabled title="TP đã được Filled ở ít nhất một Entry"' : ''}>×</button></td></tr>`;
          }).join('')}
        </tbody></table>
        <div class="asset-config-footer"><span class="muted">Dùng chung cho mọi ${asset} Entry</span><button class="secondary" type="button" data-add-asset-tp="${asset}" ${configs.length >= MAX_TP_LEVELS ? 'disabled' : ''}>+ Add TP</button></div>
      </article>`;
    }).join('');
  }

  function expectedPnl(position) {
    return position.tpLevels.reduce((sum, tpState) => {
      const config = tpConfig(position, tpState);
      if (!config) return sum;
      const record = position.filledRecords.find(item => item.tpId === tpState.id);
      if (record) return sum + number(record.pnl);
      const closeQuantity = tpCloseQty(position, config);
      const price = tpPrice(position, config);
      return sum + (position.direction === 'LONG'
        ? closeQuantity * (price - position.entryPrice)
        : closeQuantity * (position.entryPrice - price));
    }, 0);
  }

  function positionMetrics(position) {
    const mark = currentPrice(position.asset);
    const upnl = unrealized(position);
    const totalPercent = assetTp(position.asset).reduce((sum, tp) => sum + number(tp.closePercent), 0);
    return `<div class="entry-metrics">
      <div class="metric"><span>Initial Volume</span><strong>${money(position.initialVolume)} USD</strong></div>
      <div class="metric"><span>Initial Quantity</span><strong>${qty(initialQty(position))}</strong></div>
      <div class="metric"><span>Remaining Quantity</span><strong>${qty(remainingQty(position))}</strong></div>
      <div class="metric"><span>Remaining Volume</span><strong>${money(remainingVolume(position))} USD</strong></div>
      <div class="metric"><span>Estimated Margin</span><strong>${money(remainingVolume(position) / Math.max(1, number(state.settings.leverage)))} USD</strong></div>
      <div class="metric"><span>Realized PnL</span><strong class="${realized(position) >= 0 ? 'positive' : 'negative'}">${money(realized(position))} USD</strong></div>
      <div class="metric"><span>Current Price</span><strong>${mark > 0 ? money(mark) : '—'}</strong></div>
      <div class="metric"><span>Unrealized PnL</span><strong class="${upnl === null ? '' : upnl >= 0 ? 'positive' : 'negative'}">${upnl === null ? '—' : `${money(upnl)} USD`}</strong></div>
      <div class="metric expected-pnl"><span>${totalPercent >= 99.999999 ? 'Expected PnL if Fully Closed' : 'Expected PnL for Allocated TP'}</span><strong class="${expectedPnl(position) >= 0 ? 'positive' : 'negative'}">${money(expectedPnl(position))} USD</strong></div>
    </div>`;
  }

  function renderTpTable(position) {
    const configs = assetTp(position.asset);
    const totalPercent = configs.reduce((sum, tp) => sum + number(tp.closePercent), 0);
    const totalCloseValue = position.tpLevels.reduce((sum, tpState) => {
      const config = configs.find(tp => tp.id === tpState.id);
      if (!config) return sum;
      const record = position.filledRecords.find(item => item.tpId === tpState.id);
      return sum + (record ? number(record.closeValue) : tpCloseQty(position, config) * tpPrice(position, config));
    }, 0);
    return `<details class="tp-editor" open>
      <summary>Take Profit (${position.tpLevels.length} levels · ${money(totalPercent)}%)</summary>
      <div class="table-wrapper"><table class="tp-table">
        <thead><tr><th>TP</th><th>TP Price</th><th>Close Value (USD)</th><th>Realized / Expected PnL (USD)</th><th>Status / Action</th></tr></thead>
        <tbody>${position.tpLevels.map((tpState, index) => {
          const config = configs.find(tp => tp.id === tpState.id);
          if (!config) return '';
          const price = tpPrice(position, config);
          const closeQuantity = tpCloseQty(position, config);
          const record = position.filledRecords.find(item => item.tpId === tpState.id);
          const closeValue = record ? number(record.closeValue) : closeQuantity * price;
          const pnl = position.direction === 'LONG'
            ? closeQuantity * (price - position.entryPrice)
            : closeQuantity * (position.entryPrice - price);
          const filled = tpState.status === 'FILLED';
          const blockedByPrevious = position.tpLevels.slice(0, index).some(previous => previous.status !== 'FILLED');
          return `<tr data-position-id="${escapeHtml(position.id)}" data-tp-id="${escapeHtml(tpState.id)}">
            <td>TP${index + 1}</td><td>${money(price)}</td><td>${money(closeValue)}</td>
            <td class="${(record ? number(record.pnl) : pnl) >= 0 ? 'positive' : 'negative'}">${money(record ? record.pnl : pnl)}</td>
            <td>${filled ? `<span class="tp-status filled">FILLED</span><small> @ ${money(record.fillPrice)}</small>` : `<span class="tp-status pending">PENDING</span><div class="entry-actions"><button class="success-btn" type="button" data-fill-tp ${blockedByPrevious || config.closePercent <= 0 ? 'disabled title="Hoàn thành TP trước và cấu hình Close (%) lớn hơn 0"' : ''}>Mark Filled</button></div>`}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <div class="tp-totals">
        <div><span>Total Expected Close Value</span><strong>${money(totalCloseValue)} USD</strong></div>
        <div><span>${totalPercent >= 99.999999 ? 'Total Expected PnL if Fully Closed' : 'Expected PnL for Allocated TP'}</span><strong class="${expectedPnl(position) >= 0 ? 'positive' : 'negative'}">${money(expectedPnl(position))} USD</strong></div>
      </div>
    </details>`;
  }

  function renderPositions() {
    $('#positionsContainer').innerHTML = ASSETS.map(asset => {
      const positions = state.positions.filter(position => position.asset === asset);
      return `<section class="asset-block"><div class="asset-block-head"><div><h3>${asset}</h3><span class="muted">${positions.length}/3 Entries · Price: ${currentPrice(asset) > 0 ? money(currentPrice(asset)) : 'Not set'}</span></div></div>
        ${positions.length ? positions.map((position, index) => `<article class="entry-card">
          <div class="entry-head"><div class="entry-title">${asset} · Entry ${index + 1} · ${position.direction} · ${money(position.entryPrice)} USD</div>
          <div class="entry-actions"><button class="secondary" type="button" data-edit-position="${escapeHtml(position.id)}" ${position.filledRecords.length ? 'disabled title="Không thể sửa Entry đã có TP Filled"' : ''}>Edit</button><button class="secondary" type="button" data-delete-position="${escapeHtml(position.id)}">Delete</button></div></div>
          ${positionMetrics(position)}${renderTpTable(position)}</article>`).join('') : '<div class="empty-state">Chưa có Entry cho tài sản này.</div>'}
      </section>`;
    }).join('');
  }

  function card(label, value, className = '') {
    return `<div class="summary-card"><span>${label}</span><strong class="${className}">${value}</strong></div>`;
  }
  function renderSummary() {
    const balance = number(state.settings.initialBalance) + allRealized();
    const upnl = allUnrealized();
    const equity = upnl === null ? null : balance + upnl;
    $('#portfolioSummary').innerHTML = [
      card('Initial Balance', `${money(state.settings.initialBalance)} USD`),
      card('Current Balance', `${money(balance)} USD`),
      card('Total Realized PnL', `${money(allRealized())} USD`, allRealized() >= 0 ? 'positive' : 'negative'),
      card('Total Unrealized PnL', upnl === null ? '— (set all Current Prices)' : `${money(upnl)} USD`, upnl === null ? '' : upnl >= 0 ? 'positive' : 'negative'),
      card('Equity', equity === null ? '—' : `${money(equity)} USD`, equity === null ? '' : equity >= 0 ? 'positive' : 'negative'),
      card('Remaining Position Volume', `${money(totalRemainingVolume())} USD`)
    ].join('');
    $('#assetSummaryBody').innerHTML = ASSETS.map(asset => {
      const positions = state.positions.filter(position => position.asset === asset);
      const volume = positions.reduce((sum, position) => sum + remainingVolume(position), 0);
      const margin = volume / Math.max(1, number(state.settings.leverage));
      const rpnl = positions.reduce((sum, position) => sum + realized(position), 0);
      const hasMissingPrice = positions.some(position => remainingQty(position) > 1e-12 && currentPrice(asset) <= 0);
      const upnl = hasMissingPrice ? null : positions.reduce((sum, position) => sum + (unrealized(position) ?? 0), 0);
      return `<tr><td>${asset}</td><td>${positions.length}</td><td>${money(volume)}</td><td>${money(margin)}</td><td class="${rpnl >= 0 ? 'positive' : 'negative'}">${money(rpnl)}</td><td class="${upnl === null ? '' : upnl >= 0 ? 'positive' : 'negative'}">${upnl === null ? '—' : money(upnl)}</td></tr>`;
    }).join('') + `<tr><th>Total</th><th>${state.positions.length}</th><th>${money(totalRemainingVolume())}</th><th>${money(usedMargin())}</th><th>${money(allRealized())}</th><th>${upnl === null ? '—' : money(upnl)}</th></tr>`;
  }
  function renderMargin() {
    const balance = number(state.settings.initialBalance);
    const limit = maxNotional();
    const volume = totalRemainingVolume();
    const margin = usedMargin();
    const available = balance - margin;
    const utilization = balance > 0 ? margin / balance * 100 : (margin > 0 ? Infinity : 0);
    const exceeded = volume > limit + 1e-8 || available < -1e-8;
    $('#marginStatus').textContent = exceeded ? 'LIMIT EXCEEDED' : 'Within Limit';
    $('#marginStatus').className = `badge ${exceeded ? 'danger' : 'safe'}`;
    $('#marginSummary').innerHTML = [
      card('Maximum Position Volume', `${money(limit)} USD`),
      card('Total Remaining Volume', `${money(volume)} USD`),
      card('Used Margin', `${money(margin)} USD`),
      card('Available Margin', `${money(available)} USD`, available < 0 ? 'negative' : ''),
      card('Margin Utilization', Number.isFinite(utilization) ? `${money(utilization)}%` : '∞'),
      card('Remaining Notional Capacity', `${money(limit - volume)} USD`, limit - volume < 0 ? 'negative' : '')
    ].join('');
    $('#marginMeterFill').style.width = `${Math.min(100, Number.isFinite(utilization) ? Math.max(0, utilization) : 100)}%`;
    $('#marginMeterFill').style.background = exceeded ? '#dc2626' : utilization >= 80 ? '#d97706' : '#16a34a';
    $('#marginMessage').textContent = exceeded
      ? 'Cảnh báo: Portfolio đang vượt giới hạn Notional hoặc Margin. Không nên mở thêm vị thế.'
      : `Portfolio đang trong giới hạn. ${money(Math.max(0, limit - volume))} USD Notional còn khả dụng.`;
  }
  function renderAll() {
    renderConfiguration(); renderPositions(); renderSummary(); renderMargin();
  }
  function validTpAllocation(asset) {
    const configs = assetTp(asset);
    const total = configs.reduce((sum, tp) => sum + number(tp.closePercent), 0);
    return configs.length > 0 && configs.length <= MAX_TP_LEVELS && total <= 100 + 1e-8 && configs.every(tp => tp.deviation > 0 && tp.closePercent >= 0);
  }

  function handleAddPosition(event) {
    event.preventDefault();
    const asset = $('#positionAsset').value;
    const direction = $('#positionDirection').value;
    const entryPrice = number($('#entryPrice').value);
    const initialVolume = number($('#entryVolume').value);
    if (entryPrice <= 0 || initialVolume <= 0) return showFeedback('Entry Price và Volume phải lớn hơn 0.', 'warning');
    if (state.positions.filter(position => position.asset === asset).length >= 3) return showFeedback(`${asset} đã đạt giới hạn 3 Entries.`, 'warning');
    if (!validTpAllocation(asset)) return showFeedback(`${asset} TP Configuration không hợp lệ.`, 'warning');
    const candidate = { id: uid(), asset, direction, entryPrice, initialVolume, tpLevels: assetTp(asset).map(tp => ({ id: tp.id, status: 'PENDING' })), filledRecords: [] };
    const candidateMark = currentPrice(asset) > 0 ? currentPrice(asset) : entryPrice;
    const projected = totalRemainingVolume() + (candidate.initialVolume / entryPrice * candidateMark);
    if (projected > maxNotional() + 1e-8) return showFeedback(`Không thể thêm Entry: tổng Notional dự kiến ${money(projected)} USD vượt giới hạn ${money(maxNotional())} USD.`, 'warning');
    state.positions.push(candidate);
    persist(); renderAll(); $('#positionForm').reset();
    showFeedback(`${asset} Entry đã được thêm thành công.`);
  }

  function updateAssetTpField(row, field, value) {
    const asset = row.dataset.asset;
    const tp = assetTp(asset).find(item => item.id === row.dataset.configTpId);
    if (!tp) return;
    const parsed = number(value);
    if (parsed <= 0 && field === 'deviation') return renderAll();
    if (parsed < 0 || (field === 'closePercent' && parsed > 100)) return renderAll();
    const previous = tp[field];
    tp[field] = parsed;
    if (!validTpAllocation(asset)) {
      tp[field] = previous;
      showFeedback('Tổng Close (%) của mỗi coin không được vượt quá 100%.', 'warning');
    }
    persist(); renderAll();
  }

  function markFilled(row) {
    const position = state.positions.find(item => item.id === row.dataset.positionId);
    const tpState = position?.tpLevels.find(item => item.id === row.dataset.tpId);
    const config = position && tpState ? tpConfig(position, tpState) : null;
    if (!position || !tpState || !config || tpState.status === 'FILLED') return;
    const tpIndex = position.tpLevels.findIndex(item => item.id === tpState.id);
    if (position.tpLevels.slice(0, tpIndex).some(previous => previous.status !== 'FILLED')) return showFeedback('Hãy hoàn thành các TP trước đó theo thứ tự TP1 → TP2 → TP3.', 'warning');
    if (!validTpAllocation(position.asset) || config.closePercent <= 0) return showFeedback('TP Configuration không hợp lệ hoặc Close (%) bằng 0.', 'warning');
    const closeQuantity = tpCloseQty(position, config);
    const targetPrice = tpPrice(position, config);
    const actualInput = window.prompt(`Nhập giá khớp thực tế cho TP (TP Price dự kiến: ${money(targetPrice)}).`, String(targetPrice));
    if (actualInput === null) return;
    const fillPrice = number(actualInput);
    if (fillPrice <= 0) return showFeedback('Giá khớp thực tế phải lớn hơn 0.', 'warning');
    if (filledQty(position) + closeQuantity > initialQty(position) + 1e-8) return showFeedback('Close Quantity vượt Quantity ban đầu.', 'warning');
    const pnl = position.direction === 'LONG'
      ? closeQuantity * (fillPrice - position.entryPrice)
      : closeQuantity * (position.entryPrice - fillPrice);
    const closeValue = closeQuantity * fillPrice;
    position.filledRecords.push({ id: uid(), tpId: tpState.id, fillPrice, closeQuantity, closeValue, pnl, filledAt: new Date().toISOString() });
    tpState.status = 'FILLED';
    persist(); renderAll(); showFeedback(`${position.asset} TP đã được ghi nhận Filled.`);
  }

  function editPosition(id) {
    const position = state.positions.find(item => item.id === id);
    if (!position || position.filledRecords.length) return;
    const entry = window.prompt('Entry Price mới:', String(position.entryPrice));
    if (entry === null) return;
    const volume = window.prompt('Volume mới (USD):', String(position.initialVolume));
    if (volume === null) return;
    const priceValue = number(entry), volumeValue = number(volume);
    if (priceValue <= 0 || volumeValue <= 0) return showFeedback('Entry Price và Volume phải lớn hơn 0.', 'warning');
    const old = { entryPrice: position.entryPrice, initialVolume: position.initialVolume };
    position.entryPrice = priceValue; position.initialVolume = volumeValue;
    if (totalRemainingVolume() > maxNotional() + 1e-8) {
      Object.assign(position, old);
      return showFeedback('Không thể cập nhật vì tổng Notional vượt giới hạn.', 'warning');
    }
    persist(); renderAll(); showFeedback('Entry đã được cập nhật.');
  }

  function deletePosition(id) {
    const position = state.positions.find(item => item.id === id);
    if (!position) return;
    state.positions = state.positions.filter(item => item.id !== id);
    persist(); renderAll(); showFeedback('Entry đã được xóa.');
  }

  function addAssetTp(asset) {
    const configs = assetTp(asset);
    if (configs.length >= MAX_TP_LEVELS) return;
    const lastDeviation = configs.length ? configs[configs.length - 1].deviation : 0;
    const config = { id: uid(), deviation: lastDeviation + 5, closePercent: 0 };
    configs.push(config);
    state.positions.filter(position => position.asset === asset).forEach(position => position.tpLevels.push({ id: config.id, status: 'PENDING' }));
    persist(); renderAll();
  }

  function removeAssetTp(row) {
    const asset = row.dataset.asset;
    const tpId = row.dataset.configTpId;
    if (assetTp(asset).length <= 1) return showFeedback('Mỗi coin cần có ít nhất một TP Level.', 'warning');
    const used = state.positions.some(position => position.asset === asset && position.tpLevels.some(tp => tp.id === tpId && tp.status === 'FILLED'));
    if (used) return showFeedback('Không thể xóa TP đã được Filled ở ít nhất một Entry.', 'warning');
    state.assetTpConfigs[asset] = assetTp(asset).filter(tp => tp.id !== tpId);
    state.positions.filter(position => position.asset === asset).forEach(position => {
      position.tpLevels = position.tpLevels.filter(tp => tp.id !== tpId);
    });
    persist(); renderAll();
  }

  $('#positionForm').addEventListener('submit', handleAddPosition);
  $('#initialBalance').addEventListener('change', event => {
    const value = number(event.target.value);
    if (value < 0) return renderAll();
    state.settings.initialBalance = value; persist(); renderAll();
  });
  $('#leverage').addEventListener('change', event => {
    const value = number(event.target.value);
    if (value < 1) return renderAll();
    state.settings.leverage = value; persist(); renderAll();
  });
  $('#assetPrices').addEventListener('change', event => {
    if (event.target.matches('[data-asset-price]')) {
      const asset = event.target.dataset.assetPrice;
      const value = number(event.target.value);
      if (value < 0) return renderAll();
      state.assetPrices[asset] = value; persist(); renderAll();
      return;
    }
    if (event.target.matches('[data-asset-tp-field]')) {
      const row = event.target.closest('tr[data-config-tp-id]');
      updateAssetTpField(row, event.target.dataset.assetTpField, event.target.value);
    }
  });
  $('#assetPrices').addEventListener('click', event => {
    const target = event.target;
    if (target.matches('[data-add-asset-tp]')) addAssetTp(target.dataset.addAssetTp);
    else if (target.matches('[data-remove-asset-tp]')) removeAssetTp(target.closest('tr[data-config-tp-id]'));
  });
  $('#positionsContainer').addEventListener('click', event => {
    const target = event.target;
    const row = target.closest('tr[data-position-id]');
    if (target.matches('[data-fill-tp]')) markFilled(row);
    else if (target.matches('[data-edit-position]')) editPosition(target.dataset.editPosition);
    else if (target.matches('[data-delete-position]')) deletePosition(target.dataset.deletePosition);
  });
  $('#resetSimulation').addEventListener('click', () => {
    state.positions.forEach(position => {
      position.filledRecords = [];
      position.tpLevels.forEach(tp => { tp.status = 'PENDING'; });
    });
    persist(); renderAll(); showFeedback('TP Simulation đã được reset.');
  });
  $('#resetPortfolio').addEventListener('click', () => {
    state = freshState(); persist(); renderAll(); showFeedback('Portfolio đã được reset.');
  });
  renderAll();
})();
