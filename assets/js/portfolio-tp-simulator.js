'use strict';
(() => {
  const STORAGE_KEY = 'portfolioTpSimulator_v1';
  const ASSETS = ['BTC', 'ETH', 'XAU'];
  const DEFAULT_TPS = [
    { id: 'tp-1', deviation: 5, closePercent: 60 },
    { id: 'tp-2', deviation: 10, closePercent: 40 }
  ];
  const MAX_ENTRIES = 5;
  const PRICE_REFRESH_MS = 30_000;
  const OKX_TICKER_BASES = ['https://openapi.okx.com', 'https://www.okx.com'];
  const OKX_REQUEST_TIMEOUT_MS = 12_000;
  const OKX_INSTRUMENTS = {
    BTC: 'BTC-USDT-SWAP',
    ETH: 'ETH-USDT-SWAP',
    XAU: 'XAU-USDT-SWAP'
  };
  const $ = selector => document.querySelector(selector);
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const money = value => number(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `p-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const defaultTpConfigs = () => DEFAULT_TPS.map(tp => ({ ...tp }));

  function freshState() {
    return {
      settings: { initialBalance: 2000, leverage: 3 },
      assetPrices: { BTC: 0, ETH: 0, XAU: 0 },
      assetPriceUpdatedAt: { BTC: null, ETH: null, XAU: null },
      tpConfigs: defaultTpConfigs(),
      positions: [],
      entryHistory: Array(MAX_ENTRIES).fill(null)
    };
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return freshState();
      const state = freshState();
      state.settings = { ...state.settings, ...(saved.settings || {}) };
      state.assetPrices = { ...state.assetPrices, ...(saved.assetPrices || {}) };
      state.assetPriceUpdatedAt = { ...state.assetPriceUpdatedAt, ...(saved.assetPriceUpdatedAt || {}) };
      // Migrate the v50 per-asset TP configuration into one portfolio-wide configuration.
      let oldConfigs = saved.tpConfigs;
      if (!Array.isArray(oldConfigs)) {
        oldConfigs = ASSETS.map(asset => saved.assetTpConfigs?.[asset]).find(config => Array.isArray(config) && config.length)
          || saved.positions?.find(position => Array.isArray(position.tpLevels) && position.tpLevels.length)?.tpLevels;
      }
      if (Array.isArray(oldConfigs) && oldConfigs.length) {
        // Retain the first two TP deviations; remove third TP and standardize allocations.
        state.tpConfigs = DEFAULT_TPS.map((fallback, index) => {
          const old = oldConfigs[index] || fallback;
          return { id: fallback.id, deviation: number(old.deviation) || fallback.deviation, closePercent: fallback.closePercent };
        });
      }
      state.positions = (Array.isArray(saved.positions) ? saved.positions : []).map(position => {
        const oldLevels = Array.isArray(position.tpLevels) ? position.tpLevels : [];
        const oldRecords = Array.isArray(position.filledRecords) ? position.filledRecords : [];
        return {
          id: position.id || uid(),
          slot: Number.isInteger(position.slot) && position.slot >= 0 && position.slot < MAX_ENTRIES ? position.slot : undefined,
          asset: ASSETS.includes(position.asset) ? position.asset : 'BTC',
          direction: position.direction === 'SHORT' ? 'SHORT' : 'LONG',
          entryPrice: number(position.entryPrice),
          initialVolume: number(position.initialVolume),
          tpLevels: state.tpConfigs.map((config, index) => ({ id: config.id, status: oldLevels[index]?.status === 'FILLED' ? 'FILLED' : 'PENDING' })),
          filledRecords: oldRecords.flatMap(record => {
            const oldIndex = oldLevels.findIndex(level => level.id === record.tpId);
            if (oldIndex >= state.tpConfigs.length) return [];
            return [{ ...record, tpId: state.tpConfigs[oldIndex >= 0 ? oldIndex : 0].id }];
          })
        };
      });
      const usedSlots = new Set();
      state.positions.forEach((position, index) => {
        if (position.slot === undefined || usedSlots.has(position.slot)) {
          let slot = 0;
          while (usedSlots.has(slot) && slot < MAX_ENTRIES) slot++;
          position.slot = slot;
        }
        usedSlots.add(position.slot);
      });
      const savedHistory = Array.isArray(saved.entryHistory) ? saved.entryHistory : [];
      state.entryHistory = Array.from({ length: MAX_ENTRIES }, (_, index) => {
        const item = savedHistory[index];
        if (item && typeof item === 'object') return { ...item, slot: index };
        const position = state.positions.find(entry => entry.slot === index);
        return position ? historySnapshot(position, index) : null;
      });
      return state;
    } catch (error) {
      console.warn('Portfolio data could not be loaded.', error);
      return freshState();
    }
  }

  let state = loadState();
  let tpConfigError = false;
  let marketRefreshInFlight = false;
  let marketTransportState = 'connecting';
  let marketTransportMessage = 'Đang tải giá từ OKX REST API…';
  const priceStatuses = Object.fromEntries(ASSETS.map(asset => [asset, { state: 'loading', message: 'Đang kết nối OKX…' }]));
  const persist = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  function historySnapshot(position, slot) {
    return {
      slot, positionId: position.id, asset: position.asset, direction: position.direction,
      initialVolume: position.initialVolume, entryPrice: position.entryPrice,
      updatedAt: new Date().toISOString()
    };
  }
  const syncHistory = position => {
    if (Number.isInteger(position.slot)) state.entryHistory[position.slot] = historySnapshot(position, position.slot);
  };
  const initialQty = position => position.entryPrice > 0 ? position.initialVolume / position.entryPrice : 0;
  const filledQty = position => position.filledRecords.reduce((sum, record) => sum + number(record.closeQuantity), 0);
  const remainingQty = position => Math.max(0, initialQty(position) - filledQty(position));
  const realized = position => position.filledRecords.reduce((sum, record) => sum + number(record.pnl), 0);
  const currentPrice = asset => number(state.assetPrices[asset]);
  const tpPrice = (position, config) => position.direction === 'LONG'
    ? position.entryPrice * (1 + config.deviation / 100)
    : position.entryPrice * (1 - config.deviation / 100);
  const tpCloseQty = (position, config) => initialQty(position) * config.closePercent / 100;
  const tpRecord = (position, config) => position.filledRecords.find(record => record.tpId === config.id);
  const tpValue = (position, config) => {
    const record = tpRecord(position, config);
    return record ? number(record.closeValue) : tpCloseQty(position, config) * tpPrice(position, config);
  };
  const tpPnl = (position, config) => {
    const record = tpRecord(position, config);
    if (record) return number(record.pnl);
    const closeQuantity = tpCloseQty(position, config);
    const target = tpPrice(position, config);
    return position.direction === 'LONG'
      ? closeQuantity * (target - position.entryPrice)
      : closeQuantity * (position.entryPrice - target);
  };
  const unrealized = position => {
    const mark = currentPrice(position.asset);
    if (mark <= 0 || remainingQty(position) <= 1e-12) return remainingQty(position) <= 1e-12 ? 0 : null;
    return position.direction === 'LONG'
      ? remainingQty(position) * (mark - position.entryPrice)
      : remainingQty(position) * (position.entryPrice - mark);
  };
  const allRealized = () => state.positions.reduce((sum, position) => sum + realized(position), 0);
  const allUnrealized = () => {
    const values = state.positions.map(unrealized);
    return values.some(value => value === null) ? null : values.reduce((sum, value) => sum + value, 0);
  };
  const totalEntryVolume = () => state.positions.reduce((sum, position) => sum + position.initialVolume, 0);
  const maxNotional = () => number(state.settings.initialBalance) * number(state.settings.leverage);
  const remainingCapacity = () => maxNotional() - totalEntryVolume();
  const showFeedback = (message, type = 'success') => {
    const box = $('#positionFeedback');
    box.textContent = message;
    box.className = `status ${type}`;
    box.hidden = false;
  };

  function renderConfiguration() {
    const tpCells = field => state.tpConfigs.map((config, index) =>
      `<td><input data-tp-config="${config.id}" data-tp-field="${field}" aria-label="TP${index + 1} ${field}" type="number" min="${field === 'deviation' ? '0.01' : '0'}" ${field === 'closePercent' ? 'max="100" step="10"' : 'step="any"'} value="${config[field]}"></td>`
    ).join('');
    const latestMarketUpdate = ASSETS
      .map(asset => state.assetPriceUpdatedAt[asset])
      .filter(Boolean)
      .sort()
      .pop();
    const updatedFooter = latestMarketUpdate
      ? `Updated ${new Date(latestMarketUpdate).toLocaleTimeString('vi-VN')}`
      : 'Updated —';
    const assetFields = ASSETS.map(asset => {
      const status = priceStatuses[asset];
      const updatedAt = state.assetPriceUpdatedAt[asset]
        ? `Updated ${new Date(state.assetPriceUpdatedAt[asset]).toLocaleTimeString('vi-VN')}`
        : 'Chưa có dữ liệu';
      return `
      <div class="market-price-item" data-market-asset="${asset}">
        <span class="market-price-asset">${asset}USD</span>
        <input id="assetPrice${asset}" data-asset-price="${asset}" aria-label="${asset} market price" type="number" min="0" step="any" value="${currentPrice(asset) || ''}" readonly aria-readonly="true">
        <span class="market-price-status is-${escapeHtml(status.state)}" role="status" aria-label="${escapeHtml(status.message)}">${escapeHtml(status.message)}</span>
        <span class="market-price-updated">${escapeHtml(updatedAt)}</span>
      </div>`;
    }).join('');
    $('#portfolioConfigBody').innerHTML = `
      <div class="config-top-grid">
        <div class="field"><label for="initialBalance">Initial Balance (USD)</label><input id="initialBalance" type="number" min="0" step="any" value="${state.settings.initialBalance}"></div>
        <div class="field"><label for="leverage">Leverage (x)</label><input id="leverage" type="number" min="1" step="1" value="${state.settings.leverage}"></div>
        <div class="field"><label>Max Volume (USD)</label><output id="maxPositionVolume" class="config-output">${money(maxNotional())}</output></div>
      </div>
      <div class="config-tp-grid">
        <div class="config-tp-matrix">
          <table class="config-tp-table">
            <thead><tr><th>TP</th><th>TP1</th><th>TP2</th></tr></thead>
            <tbody>
              <tr><th>Deviation (%)</th>${tpCells('deviation')}</tr>
              <tr><th>Close (%)</th>${tpCells('closePercent')}</tr>
            </tbody>
          </table>
          <div id="tpConfigMessage" class="tp-config-message"${tpConfigError ? '' : ' hidden'} role="alert">Tổng Close (%) của 2 TP không được vượt quá 100%.</div>
        </div>
      </div>
      <div class="config-assets-section">
        <div class="config-assets-header"><h3 class="config-assets-title">Market Price</h3><span class="market-price-connection is-${escapeHtml(marketTransportState)}" id="portfolioMarketConnection" role="status">${escapeHtml(marketTransportMessage)}</span></div>
        <div class="config-assets-grid">${assetFields}</div>
        <div class="market-prices-footer"><span id="portfolioMarketUpdated">${escapeHtml(updatedFooter)}</span></div>
      </div>`;
  }

  function renderPositions() {
    $('#positionsBody').innerHTML = state.positions.length ? state.positions.map((position, positionIndex) => {
      const tpRows = state.tpConfigs.map((config, tpIndex) => {
        const price = tpPrice(position, config);
        const pnl = tpPnl(position, config);
        return `<tr><th scope="row">TP${tpIndex + 1}</th><td>${money(price)}</td><td>${money(tpValue(position, config))}</td>
          <td class="${pnl >= 0 ? 'positive' : 'negative'}">${money(pnl)}</td></tr>`;
      }).join('');
      return `<article class="position-card">
        <div class="position-card-heading"><h3>Position ${position.slot + 1}</h3>
          <span class="position-asset-tag">${escapeHtml(position.asset)} · ${position.direction}</span>
          <button class="secondary compact-action" type="button" data-delete-position="${escapeHtml(position.id)}" aria-label="Delete Position ${position.slot + 1}">Delete</button>
        </div>
        <table class="position-entry-table">
          <thead><tr><th>Asset</th><th>Direction</th><th>Volume</th><th>Entry Price</th><th>PnL</th></tr></thead>
          <tbody><tr>
            <td>${escapeHtml(position.asset)}</td><td>${position.direction}</td>
            <td><input class="position-edit-input" data-position-field="initialVolume" data-position-id="${escapeHtml(position.id)}" aria-label="Position ${position.slot + 1} Volume" type="number" min="0.01" step="any" value="${position.initialVolume}"></td>
            <td><input class="position-edit-input" data-position-field="entryPrice" data-position-id="${escapeHtml(position.id)}" aria-label="Position ${position.slot + 1} Entry Price" type="number" min="0.00000001" step="any" value="${position.entryPrice}"></td>
            <td class="position-current-pnl ${unrealized(position) === null ? '' : unrealized(position) >= 0 ? 'positive' : 'negative'}">${unrealized(position) === null ? '—' : `${money(unrealized(position))}`}</td>
          </tr></tbody>
        </table>
        <table class="position-tp-table">
          <thead><tr><th>Take Profit</th><th>Price (USD)</th><th>Value (USD)</th><th>PnL (USD)</th></tr></thead>
          <tbody>${tpRows}</tbody>
        </table>
      </article>`;
    }).join('') : '<div class="empty-state">Chưa có Entry. Hãy thêm tối đa 5 Entries cho Portfolio.</div>';
  }


  function renderPositionHistory() {
    const rows = Array.from({ length: MAX_ENTRIES }, (_, index) => {
      const item = state.entryHistory[index];
      return `<tr><th>P${index + 1}</th><td>${item ? escapeHtml(item.asset) : '—'}</td>
        <td>${item ? escapeHtml(item.direction) : '—'}</td>
        <td>${item ? money(item.initialVolume) : '—'}</td>
        <td>${item ? money(item.entryPrice) : '—'}</td>
        <td>${item && item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '—'}</td></tr>`;
    }).join('');
    $('#positionHistoryBody').innerHTML = rows;
  }

  function card(label, value, className = '') {
    return `<div class="summary-card"><span>${label}</span><strong class="${className}">${value}</strong></div>`;
  }

  function renderSummary() {
    // Volume is USD notional. PnL is calculated from base-asset quantity (notional / entry price).
    // Account Balance includes realized PnL; Equity adds only the unrealized PnL of open quantity.
    const initialBalance = number(state.settings.initialBalance);
    const realizedPnl = allRealized();
    const unrealizedPnl = allUnrealized();
    const balance = initialBalance + realizedPnl;
    const equity = unrealizedPnl === null ? null : balance + unrealizedPnl;
    // Keep the identity PnL = Equity - Initial Balance to prevent realized PnL being counted twice.
    const totalPnl = equity === null ? null : equity - initialBalance;
    const capacity = remainingCapacity();
    $('#portfolioSummary').innerHTML = [
      card('Balance', `${money(balance)} USD`),
      card('Equity', equity === null ? '— (set Current Price)' : `${money(equity)} USD`, equity === null ? '' : equity >= 0 ? 'positive' : 'negative'),
      card('PnL', totalPnl === null ? '— (set Current Price)' : `${money(totalPnl)} USD`, totalPnl === null ? '' : totalPnl >= 0 ? 'positive' : 'negative'),
      card('Remaining Volume', `${money(capacity)} USD`, capacity < 0 ? 'negative' : '')
    ].join('');
  }

  function validTpConfig() {
    const total = state.tpConfigs.reduce((sum, config) => sum + number(config.closePercent), 0);
    return state.tpConfigs.length === 2 && state.tpConfigs.every(config => config.deviation > 0 && config.closePercent >= 0 && config.closePercent <= 100) && total <= 100 + 1e-8;
  }

  function addPosition(event) {
    event.preventDefault();
    const asset = $('#positionAsset').value;
    const direction = $('#positionDirection').value;
    const entryPrice = number($('#entryPrice').value);
    const initialVolume = number($('#entryVolume').value);
    if (state.positions.length >= MAX_ENTRIES) return showFeedback('Portfolio đã đạt giới hạn 5 Entries.', 'warning');
    if (entryPrice <= 0 || initialVolume <= 0) return showFeedback('Entry Price và Volume phải lớn hơn 0.', 'warning');
    if (!validTpConfig()) return showFeedback('TP Configuration không hợp lệ: tổng Close (%) của TP1 và TP2 không được vượt quá 100%.', 'warning');
    if (totalEntryVolume() + initialVolume > maxNotional() + 1e-8) return showFeedback(`Không thể thêm Entry: tổng Volume vượt Max Volume ${money(maxNotional())} USD.`, 'warning');
    const occupiedSlots = new Set(state.positions.map(position => position.slot));
    let slot = 0;
    while (occupiedSlots.has(slot) && slot < MAX_ENTRIES) slot++;
    const newPosition = {
      id: uid(), slot, asset, direction, entryPrice, initialVolume,
      tpLevels: state.tpConfigs.map(config => ({ id: config.id, status: 'PENDING' })),
      filledRecords: []
    };
    state.positions.push(newPosition);
    syncHistory(newPosition);
    persist(); renderAll(); $('#positionForm').reset();
    showFeedback(`${asset} Entry đã được thêm thành công.`);
  }

  function updateTpConfig(row, field, value) {
    const config = state.tpConfigs.find(item => item.id === row.dataset.tpConfig);
    if (!config) return;
    const parsed = number(value);
    if (parsed <= 0 && field === 'deviation' || parsed < 0 || field === 'closePercent' && parsed > 100) return renderAll();
    const previous = config[field];
    config[field] = parsed;
    if (!validTpConfig()) {
      config[field] = previous;
      tpConfigError = true;
      showFeedback('Tổng Close (%) của 2 TP không được vượt quá 100%.', 'warning');
    } else {
      tpConfigError = false;
    }
    persist(); renderAll();
  }


  function updatePositionField(input) {
    const position = state.positions.find(item => item.id === input.dataset.positionId);
    if (!position) return;
    const field = input.dataset.positionField;
    if (!['initialVolume', 'entryPrice'].includes(field)) return;
    const value = number(input.value);
    if (value <= 0) {
      showFeedback('Volume và Entry Price phải lớn hơn 0.', 'warning');
      return renderAll();
    }
    const previous = position[field];
    position[field] = value;
    if (totalEntryVolume() > maxNotional() + 1e-8) {
      position[field] = previous;
      showFeedback('Không thể cập nhật vì tổng Entry Volume vượt Maximum Volume.', 'warning');
      return renderAll();
    }
    syncHistory(position);
    persist();
    renderAll();
    showFeedback('Position đã được cập nhật.');
  }

  function deletePosition(id) {
    const position = state.positions.find(item => item.id === id);
    if (!position) return;
    state.positions = state.positions.filter(item => item.id !== id);
    if (Number.isInteger(position.slot)) state.entryHistory[position.slot] = null;
    persist(); renderAll(); showFeedback('Position đã được xóa và Position History đã được cập nhật.');
  }

  function updateMarketPriceUI(asset) {
    const input = $(`#assetPrice${asset}`);
    const status = priceStatuses[asset];
    if (input) input.value = currentPrice(asset) > 0 ? String(currentPrice(asset)) : '';
    const statusElement = $(`#assetPrice${asset}`)?.parentElement?.querySelector('.market-price-status');
    const updatedElement = $(`#assetPrice${asset}`)?.parentElement?.querySelector('.market-price-updated');
    if (statusElement) {
      statusElement.className = `market-price-status is-${status.state}`;
      statusElement.textContent = status.message;
    }
    if (updatedElement) {
      updatedElement.textContent = state.assetPriceUpdatedAt[asset]
        ? `Updated ${new Date(state.assetPriceUpdatedAt[asset]).toLocaleTimeString('vi-VN')}`
        : 'Chưa có dữ liệu';
    }
    const connectionNode = $('#portfolioMarketConnection');
    const updatedFooter = $('#portfolioMarketUpdated');
    if (connectionNode) {
      connectionNode.className = `market-price-connection is-${marketTransportState}`;
      connectionNode.textContent = marketTransportMessage;
    }
    if (updatedFooter) {
      const latest = ASSETS.map(symbol => state.assetPriceUpdatedAt[symbol]).filter(Boolean).sort().pop();
      updatedFooter.textContent = latest ? `Updated ${new Date(latest).toLocaleTimeString('vi-VN')}` : 'Updated —';
    }
  }

  async function fetchAssetPrice(asset) {
    const instrument = OKX_INSTRUMENTS[asset];
    let lastError = null;

    for (const baseUrl of OKX_TICKER_BASES) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), OKX_REQUEST_TIMEOUT_MS);
      try {
        const url = `${baseUrl}/api/v5/market/ticker?instId=${encodeURIComponent(instrument)}`;
        const response = await fetch(url, {
          method: 'GET',
          mode: 'cors',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`HTTP ${response.status} (${new URL(baseUrl).host})`);
        const payload = await response.json();
        if (payload.code !== '0' || !Array.isArray(payload.data)) {
          throw new Error(payload.msg || `OKX error ${payload.code || 'unknown'}`);
        }
        const ticker = payload.data.find(item => item.instId === instrument);
        const price = Number(ticker?.last);
        if (!ticker || !Number.isFinite(price) || price <= 0) {
          throw new Error(`Không có giá hợp lệ cho ${instrument}.`);
        }

        applyMarketTicker(asset, price, ticker.ts);
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
      } finally {
        window.clearTimeout(timeout);
      }
    }

    if (lastError) {
      const reason = lastError.name === 'AbortError' ? 'OKX phản hồi quá thời gian.' : lastError.message;
      priceStatuses[asset] = {
        state: currentPrice(asset) > 0 ? 'stale' : 'error',
        message: currentPrice(asset) > 0
          ? `Lỗi cập nhật · giữ giá gần nhất (${reason})`
          : `Không lấy được giá · ${reason}`
      };
      console.warn(`Unable to fetch ${asset} price from OKX.`, lastError);
    }
    updateMarketPriceUI(asset);
  }

  function applyMarketTicker(asset, price, timestamp) {
    if (!ASSETS.includes(asset) || !Number.isFinite(price) || price <= 0) return;
    state.assetPrices[asset] = price;
    state.assetPriceUpdatedAt[asset] = timestamp ? new Date(Number(timestamp)).toISOString() : new Date().toISOString();
    priceStatuses[asset] = { state: 'success', message: 'Đã kết nối OKX REST API' };
    updateMarketPriceUI(asset);
  }

  async function refreshMarketPrices() {
    // Keep one polling cycle in flight; never overlap requests for the same refresh round.
    if (marketRefreshInFlight) return marketRefreshInFlight;
    marketTransportState = 'connecting';
    marketTransportMessage = 'OKX · REST API · đang cập nhật…';
    ASSETS.forEach(updateMarketPriceUI);
    marketRefreshInFlight = Promise.all(ASSETS.map(fetchAssetPrice))
      .then(() => {
        const hasFreshPrice = ASSETS.some(asset => priceStatuses[asset].state === 'success');
        const hasAnyPrice = ASSETS.some(asset => currentPrice(asset) > 0);
        if (hasFreshPrice) {
          marketTransportState = 'success';
          marketTransportMessage = 'OKX';
        } else if (hasAnyPrice) {
          marketTransportState = 'stale';
          marketTransportMessage = 'OKX · dữ liệu gần nhất (Stale)';
        } else {
          marketTransportState = 'error';
          marketTransportMessage = 'OKX · không thể lấy dữ liệu';
        }
        persist();
        renderSummary();
        ASSETS.forEach(updateMarketPriceUI);
      })
      .finally(() => { marketRefreshInFlight = null; });
    return marketRefreshInFlight;
  }

  function renderAll() {
    renderConfiguration();
    renderPositions();
    renderPositionHistory();
    renderSummary();
    $('#addPosition').disabled = state.positions.length >= MAX_ENTRIES || remainingCapacity() <= 0;
  }

  $('#positionForm').addEventListener('submit', addPosition);
  $('#portfolioConfigBody').addEventListener('change', event => {
    const target = event.target;
    if (target.id === 'initialBalance') {
      const value = number(target.value);
      if (value < 0) return renderAll();
      state.settings.initialBalance = value; persist(); renderAll();
    } else if (target.id === 'leverage') {
      const value = number(target.value);
      if (value < 1) return renderAll();
      state.settings.leverage = value; persist(); renderAll();
    } else if (target.matches('[data-tp-field]')) {
      updateTpConfig({ dataset: { tpConfig: target.dataset.tpConfig } }, target.dataset.tpField, target.value);
    }
  });
  $('#positionsBody').addEventListener('change', event => {
    if (event.target.matches('[data-position-field]')) updatePositionField(event.target);
  });
  $('#positionsBody').addEventListener('click', event => {
    const target = event.target;
    if (target.matches('[data-delete-position]')) deletePosition(target.dataset.deletePosition);
  });
  $('#resetPortfolio').addEventListener('click', () => {
    const assetPrices = { ...state.assetPrices };
    const assetPriceUpdatedAt = { ...state.assetPriceUpdatedAt };
    state = freshState();
    state.assetPrices = assetPrices;
    state.assetPriceUpdatedAt = assetPriceUpdatedAt;
    persist(); renderAll(); showFeedback('Portfolio đã được reset.');
  });
  tpConfigError = !validTpConfig();
  ASSETS.forEach(asset => {
    if (currentPrice(asset) > 0) priceStatuses[asset] = { state: 'stale', message: 'Giá đã lưu · đang cập nhật' };
  });
  renderAll();
  // Both Entry Management and Account Status use the same OKX REST ticker polling interval.
  refreshMarketPrices();
  window.setInterval(refreshMarketPrices, PRICE_REFRESH_MS);
})();
