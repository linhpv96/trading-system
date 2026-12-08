'use strict';
(() => {
  const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
  const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const alertMoneyFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const parse = value => value === '' || value == null ? null : Number(value);
  const fmt = value => Number.isFinite(value) ? moneyFormat.format(value) : '—';
  const fmtAlertMoney = value => Number.isFinite(value) ? alertMoneyFormat.format(value) : '—';
  const fmtQuantity = value => Number.isFinite(value) ? numberFormat.format(value) : '—';

  const HISTORY_STORAGE_KEY = 'tradingSystem.accountStatus.positionHistory.v2';
  const LEGACY_HISTORY_STORAGE_KEY = 'tradingSystem.accountStatus.positionHistory.v1';
  const historyKey = (accountId, positionNo) => `${accountId}-${positionNo}`;

  function loadHistory() {
    try {
      const current = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || 'null');
      if (current && typeof current === 'object') return current;
      const legacy = JSON.parse(localStorage.getItem(LEGACY_HISTORY_STORAGE_KEY) || '{}');
      const migrated = {};
      ['1', '2'].forEach(accountId => {
        const records = Array.isArray(legacy[accountId]) ? legacy[accountId] : [];
        records.forEach(record => {
          const match = /^Position\s+([1-3])$/i.exec(record.position || '');
          if (!match) return;
          const key = historyKey(accountId, Number(match[1]));
          if (!migrated[key] || new Date(record.savedAt) > new Date(migrated[key].savedAt)) {
            migrated[key] = { ...record, account: accountId, positionNo: Number(match[1]) };
          }
        });
      });
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    } catch (_) {
      return {};
    }
  }

  let positionHistory = loadHistory();
  const persistHistory = () => localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(positionHistory));
  const formatTimestamp = value => value ? new Date(value).toLocaleString() : '—';
  const field = (row, name) => row.querySelector(`[data-field="${name}"]`);

  function getSavedMaxPositions(accountId) {
    const savedPositionNumbers = Object.keys(positionHistory)
      .map(key => {
        const match = new RegExp(`^${accountId}-([1-3])$`).exec(key);
        return match && positionHistory[key] ? Number(match[1]) : 0;
      })
      .filter(Boolean);
    // Position History is keyed by Position number; using the highest saved slot
    // also preserves data correctly if a user has saved non-consecutive Positions.
    return Math.max(1, ...savedPositionNumbers);
  }

  function resetPositionRow(row) {
    field(row, 'symbol').value = 'BTC';
    field(row, 'side').value = 'LONG';
    field(row, 'size').value = '1000';
    field(row, 'entry').value = '';
    field(row, 'mark').value = '';
    row.dataset.started = 'false';
    row.dataset.markAuto = row.dataset.position === '1' ? 'false' : 'true';
    const quantity = row.querySelector('[data-output="quantity"]');
    const upnl = row.querySelector('[data-output="upnl"]');
    if (quantity) quantity.textContent = '—';
    if (upnl) {
      upnl.textContent = '—';
      upnl.classList.remove('positive', 'negative');
    }
  }

  const historyCell = (row, value, label, className = '') => {
    const cell = document.createElement('td');
    cell.dataset.label = label;
    if (className) cell.className = className;
    cell.textContent = value;
    row.appendChild(cell);
  };

  function renderHistory() {
    const body = document.querySelector('[data-history-body]');
    if (!body) return;
    body.replaceChildren();
    ['1', '2'].forEach(accountId => {
      [1, 2, 3].forEach(positionNo => {
        const record = positionHistory[historyKey(accountId, positionNo)];
        const row = document.createElement('tr');
        if (!record) row.className = 'history-not-saved';
        historyCell(row, `Account ${accountId}`, 'Account');
        historyCell(row, `Position ${positionNo}`, 'Position');
        historyCell(row, record?.symbol || '—', 'Symbol');
        historyCell(row, record?.side || '—', 'Side');
        historyCell(row, record ? fmtAlertMoney(record.size) : '—', 'Size (USD)');
        historyCell(row, record ? fmtQuantity(record.entry) : '—', 'Entry Price');
        historyCell(row, record ? fmtQuantity(record.mark) : '—', 'Mark Price');
        historyCell(row, record ? fmtQuantity(record.quantity) : '—', 'Quantity');
        historyCell(row, record ? `${record.upnl > 0 ? '+' : ''}${fmt(record.upnl)}` : '—', 'Unrealized PnL (USD)',
          record && record.upnl > 0 ? 'positive' : record && record.upnl < 0 ? 'negative' : '');
        historyCell(row, record ? formatTimestamp(record.savedAt) : 'Not saved', 'Last Updated');
        body.appendChild(row);
      });
    });
  }

  function showHistoryFeedback(message, type = 'success') {
    const feedback = document.querySelector('[data-history-feedback]');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.className = `history-feedback ${type}`;
    feedback.hidden = false;
  }

  function savePositionToHistory(panel, row) {
    const accountId = panel.dataset.account;
    const positionNo = Number(row.dataset.position);
    const key = historyKey(accountId, positionNo);
    const leverage = parse(panel.querySelector('[data-account-leverage]').value);
    const position = readPosition(row, leverage);
    const previous = positionHistory[key];

    if (position.state === 'active') {
      positionHistory[key] = {
        account: accountId,
        positionNo,
        savedAt: new Date().toISOString(),
        symbol: position.symbol,
        side: position.side,
        size: position.size,
        entry: position.entry,
        mark: position.mark,
        quantity: position.quantity,
        upnl: position.upnl
      };
    } else {
      delete positionHistory[key];
    }

    try {
      persistHistory();
      renderHistory();
      return { state: position.state, changed: Boolean(previous) || position.state === 'active' };
    } catch (_) {
      if (previous) positionHistory[key] = previous;
      else delete positionHistory[key];
      showHistoryFeedback('Unable to update Position History. Please check browser storage settings.', 'error');
      return { state: 'storage-error', changed: false };
    }
  }

  const readPosition = (row, accountLeverage) => {
    const raw = {
      symbol: field(row, 'symbol').value,
      side: field(row, 'side').value,
      leverage: accountLeverage,
      size: parse(field(row, 'size').value),
      entry: parse(field(row, 'entry').value),
      mark: parse(field(row, 'mark').value)
    };
    const hasInput = row.dataset.started === 'true';
    const complete = Boolean(raw.symbol) && Boolean(raw.side) && raw.leverage > 0 &&
      raw.size > 0 && raw.entry > 0 && raw.mark > 0;
    if (!hasInput) return { state: 'empty', hasInput: false };
    if (!complete) return { state: 'incomplete', hasInput: true, ...raw };
    const quantity = raw.size / raw.entry;
    const positionValue = quantity * raw.mark;
    const initialMargin = positionValue / raw.leverage;
    const upnl = raw.side === 'LONG'
      ? quantity * (raw.mark - raw.entry)
      : quantity * (raw.entry - raw.mark);
    return { ...raw, state: 'active', hasInput: true, quantity, positionValue, initialMargin, upnl };
  };

  function hydratePositionRow(panel, row) {
    const record = positionHistory[historyKey(panel.dataset.account, Number(row.dataset.position))];
    if (record) {
      field(row, 'symbol').value = record.symbol || 'BTC';
      field(row, 'side').value = record.side || 'LONG';
      field(row, 'size').value = record.size ?? 1000;
      field(row, 'entry').value = record.entry ?? '';
      field(row, 'mark').value = record.mark ?? '';
      row.dataset.started = 'true';
      row.dataset.markAuto = 'false';
    } else {
      field(row, 'symbol').value = 'BTC';
      field(row, 'side').value = 'LONG';
      field(row, 'size').value = '1000';
      field(row, 'entry').value = '';
      field(row, 'mark').value = '';
      row.dataset.started = 'false';
      row.dataset.markAuto = row.dataset.position === '1' ? 'false' : 'true';
    }
  }

  function allRows(panel) {
    return [...panel.querySelectorAll('tr[data-position]')];
  }

  function initializeMarkPriceDefaults(panel) {
    const rows = allRows(panel);
    const symbols = [...new Set(rows.map(row => field(row, 'symbol').value).filter(Boolean))];
    symbols.forEach(symbol => {
      const source = rows.find(row => field(row, 'symbol').value === symbol && field(row, 'mark').value !== '');
      if (!source) return;
      const mark = field(source, 'mark').value;
      rows.forEach(row => {
        if (field(row, 'symbol').value === symbol) {
          field(row, 'mark').value = mark;
          row.dataset.markAuto = row === source ? 'false' : 'true';
        }
      });
    });
  }

  function visibleRows(panel) {
    return allRows(panel).filter(row => !row.hidden);
  }

  function updateMaxVolume(panel) {
    const balance = parse(panel.querySelector('[data-balance]').value);
    const leverage = parse(panel.querySelector('[data-account-leverage]').value);
    const maxVolume = panel.querySelector('[data-max-volume]');
    maxVolume.value = balance > 0 && leverage > 0 ? String(balance * leverage) : '';
  }

  function updateAccount(panel) {
    const leverage = parse(panel.querySelector('[data-account-leverage]').value);
    const rows = visibleRows(panel);
    const results = rows.map(row => {
      const position = readPosition(row, leverage);
      const set = (name, value) => {
        const cell = row.querySelector(`[data-output="${name}"]`);
        if (cell) cell.textContent = value;
      };
      if (position.state === 'active') {
        set('quantity', fmtQuantity(position.quantity));
        set('upnl', `${position.upnl > 0 ? '+' : ''}${fmt(position.upnl)}`);
        row.querySelector('[data-output="upnl"]').classList.toggle('positive', position.upnl > 0);
        row.querySelector('[data-output="upnl"]').classList.toggle('negative', position.upnl < 0);
      } else {
        ['quantity', 'upnl'].forEach(key => set(key, position.state === 'incomplete' ? 'Incomplete' : '—'));
        row.querySelector('[data-output="upnl"]').classList.remove('positive', 'negative');
      }
      return position;
    });

    const active = results.filter(item => item.state === 'active');
    const balance = parse(panel.querySelector('[data-balance]').value);
    const totalValue = active.reduce((sum, item) => sum + item.positionValue, 0);
    const totalMargin = active.reduce((sum, item) => sum + item.initialMargin, 0);
    const totalUpnl = active.reduce((sum, item) => sum + item.upnl, 0);
    const equity = balance !== null && balance >= 0 ? balance + totalUpnl : null;
    const accountLeverage = balance > 0 ? totalValue / balance : null;

    const values = {
      positionValue: fmt(totalValue),
      initialMargin: fmt(totalMargin),
      upnl: `${totalUpnl > 0 ? '+' : ''}${fmt(totalUpnl)}`,
      equity: equity === null ? '—' : fmt(equity),
      accountLeverage: accountLeverage === null ? '—' : `${numberFormat.format(accountLeverage)}x`
    };
    Object.entries(values).forEach(([key, value]) => {
      const target = panel.querySelector(`[data-summary="${key}"]`);
      target.textContent = value;
      if (key === 'upnl') {
        target.classList.toggle('positive', totalUpnl > 0);
        target.classList.toggle('negative', totalUpnl < 0);
      }
    });
  }

  function updateMarginAlert(panel) {
    const alert = panel.querySelector('[data-margin-alert]');
    const balance = parse(panel.querySelector('[data-balance]').value);
    const leverage = parse(panel.querySelector('[data-account-leverage]').value);
    const positions = visibleRows(panel).map(row => readPosition(row, leverage));
    const started = positions.filter(position => position.hasInput);
    if (!(balance > 0) || !(leverage > 0) || started.length === 0 ||
        started.some(position => position.state !== 'active')) {
      alert.hidden = true;
      return;
    }
    const totalVolume = started.reduce((sum, position) => sum + position.size, 0);
    const allowedVolume = balance * leverage;
    if (totalVolume > allowedVolume + 0.0000001) {
      alert.querySelector('[data-total-volume]').textContent = fmtAlertMoney(totalVolume);
      alert.querySelector('[data-allowed-volume]').textContent = fmtAlertMoney(allowedVolume);
      alert.hidden = false;
    } else {
      alert.hidden = true;
    }
  }

  function syncMarkPrice(panel, changedRow, changedField) {
    const rows = allRows(panel);
    const updatedRows = [];
    const symbol = field(changedRow, 'symbol').value;

    if (changedField === 'mark') {
      // The Position whose Mark Price was edited becomes the source for its Symbol group.
      const mark = field(changedRow, 'mark').value;
      changedRow.dataset.markAuto = 'false';
      rows.forEach(row => {
        if (row !== changedRow && field(row, 'symbol').value === symbol) {
          const changed = field(row, 'mark').value !== mark || row.dataset.markAuto !== 'true';
          field(row, 'mark').value = mark;
          row.dataset.markAuto = 'true';
          if (changed) updatedRows.push(row);
        }
      });
      return updatedRows;
    }

    if (changedField === 'symbol') {
      const isAuto = changedRow.dataset.markAuto === 'true';
      const peer = rows.find(row => row !== changedRow && field(row, 'symbol').value === symbol && field(row, 'mark').value !== '');
      let sourceMark = field(changedRow, 'mark').value;
      if (peer) sourceMark = field(peer, 'mark').value;
      else if (!peer && isAuto) sourceMark = '';

      const changedSelf = field(changedRow, 'mark').value !== sourceMark;
      field(changedRow, 'mark').value = sourceMark;
      changedRow.dataset.markAuto = peer || isAuto ? 'true' : 'false';
      if (changedSelf) updatedRows.push(changedRow);

      if (sourceMark !== '') {
        rows.forEach(row => {
          if (row !== changedRow && field(row, 'symbol').value === symbol) {
            const changed = field(row, 'mark').value !== sourceMark || row.dataset.markAuto !== 'true';
            field(row, 'mark').value = sourceMark;
            row.dataset.markAuto = 'true';
            if (changed) updatedRows.push(row);
          }
        });
      }
    }
    return updatedRows;
  }

  function refreshPanel(panel) {
    updateMaxVolume(panel);
    updateAccount(panel);
    updateMarginAlert(panel);
  }

  function configurePanel(panel) {
    const maxSelect = panel.querySelector('[data-max-positions]');
    const rows = allRows(panel);
    rows.forEach(row => hydratePositionRow(panel, row));
    initializeMarkPriceDefaults(panel);

    // Restore the visible Position count from this Account's saved Position History.
    maxSelect.value = String(getSavedMaxPositions(panel.dataset.account));
    let previousMax = Number(maxSelect.value);

    const updateVisibility = () => {
      const max = Number(maxSelect.value);
      if (max < previousMax) {
        const previousHistory = { ...positionHistory };
        rows.forEach(row => {
          const positionNo = Number(row.dataset.position);
          if (positionNo > max) delete positionHistory[historyKey(panel.dataset.account, positionNo)];
        });
        try {
          persistHistory();
          renderHistory();
        } catch (_) {
          positionHistory = previousHistory;
          maxSelect.value = String(previousMax);
          showHistoryFeedback('Unable to reduce Max Positions because Position History could not be updated.', 'error');
          return;
        }
        rows.forEach(row => {
          if (Number(row.dataset.position) > max) resetPositionRow(row);
        });
      } else if (max > previousMax) {
        rows.forEach(row => {
          const positionNo = Number(row.dataset.position);
          if (positionNo > previousMax && positionNo <= max) hydratePositionRow(panel, row);
        });
        initializeMarkPriceDefaults(panel);
      }
      rows.forEach(row => { row.hidden = Number(row.dataset.position) > max; });
      previousMax = max;
      refreshPanel(panel);
    };
    updateVisibility();
    maxSelect.addEventListener('change', updateVisibility);

    const handleFieldChange = event => {
      const target = event.target;
      if (target.matches('[data-field]')) {
        const row = target.closest('tr[data-position]');
        row.dataset.started = 'true';
        const affectedRows = new Set([row]);
        if (target.matches('[data-field="mark"]')) {
          syncMarkPrice(panel, row, 'mark').forEach(item => affectedRows.add(item));
          const updated = document.getElementById('lastUpdated');
          if (updated) updated.textContent = new Date().toLocaleString();
        }
        if (target.matches('[data-field="symbol"]')) {
          syncMarkPrice(panel, row, 'symbol').forEach(item => affectedRows.add(item));
        }
        // Update only the edited Position and any Positions whose Mark Price was auto-synchronized.
        affectedRows.forEach(item => {
          if (item.dataset.started === 'true') savePositionToHistory(panel, item);
        });
      }
      refreshPanel(panel);
    };

    panel.addEventListener('input', handleFieldChange);
    panel.addEventListener('change', handleFieldChange);

    panel.querySelectorAll('[data-clear]').forEach(button => {
      button.addEventListener('click', () => {
        const row = button.closest('tr[data-position]');
        row.querySelectorAll('[data-field]').forEach(input => {
          if (input.dataset.field === 'symbol') input.value = 'BTC';
          else if (input.dataset.field === 'side') input.value = 'LONG';
          else if (input.dataset.field === 'size') input.value = '1000';
          else input.value = '';
        });
        row.dataset.started = 'false';
        row.dataset.markAuto = row.dataset.position === '1' ? 'false' : 'true';
        delete positionHistory[historyKey(panel.dataset.account, Number(row.dataset.position))];
        if (row.dataset.position === '1') {
          rows.slice(1).forEach(other => {
            if (other.dataset.markAuto === 'true' && field(other, 'symbol').value === 'BTC') {
              field(other, 'mark').value = '';
              if (other.dataset.started === 'true') savePositionToHistory(panel, other);
            }
          });
        }
        try {
          persistHistory();
          renderHistory();
        } catch (_) {
          showHistoryFeedback('Unable to update Position History after clearing this Position.', 'error');
        }
        refreshPanel(panel);
      });
    });

    panel.querySelector('[data-save-history]').addEventListener('click', () => {
      const started = rows.filter(row => row.dataset.started === 'true');
      if (started.length === 0) {
        showHistoryFeedback('No Position data to save. Please enter Position details first.', 'error');
        return;
      }
      const leverage = parse(panel.querySelector('[data-account-leverage]').value);
      if (started.some(row => readPosition(row, leverage).state !== 'active')) {
        showHistoryFeedback(`Please complete all started Positions in Account ${panel.dataset.account} before saving.`, 'error');
        return;
      }
      started.forEach(row => savePositionToHistory(panel, row));
      showHistoryFeedback(`Account ${panel.dataset.account}: ${started.length} Position(s) saved to History.`, 'success');
    });
  }

  document.querySelector('[data-clear-history]').addEventListener('click', () => {
    const previous = positionHistory;
    positionHistory = {};
    try {
      persistHistory();
      renderHistory();
      document.querySelectorAll('.account-panel').forEach(panel => {
        const maxSelect = panel.querySelector('[data-max-positions]');
        maxSelect.value = '1';
        // Update the panel's internal previousMax state and hide secondary rows.
        maxSelect.dispatchEvent(new Event('change', { bubbles: true }));
        allRows(panel).forEach(row => resetPositionRow(row));
        allRows(panel).forEach(row => { row.hidden = Number(row.dataset.position) > 1; });
        refreshPanel(panel);
      });
      showHistoryFeedback('Position History cleared for all Accounts.', 'success');
    } catch (_) {
      positionHistory = previous;
      showHistoryFeedback('Unable to clear Position History. Please try again.', 'error');
    }
  });

  document.querySelectorAll('.account-panel').forEach(configurePanel);
  renderHistory();
})();
