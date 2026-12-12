'use strict';
const STORAGE_KEY = 'btc-trading-system-v5';
const LEGACY_STORAGE_KEYS = ['btc-trading-system-v4', 'btc-trading-system-v3'];
const SIMULATION_HISTORY_KEY = 'btc-trading-system-entry-simulation-history-v1';
const TRADING_SETTINGS_HISTORY_KEY = 'btc-trading-system-trading-settings-history-v1';
const DEFAULT_BALANCE = 1000;
const $ = id => document.getElementById(id);
let campaign = null;
let simulationSavedAt = null;
let accountSavedAt = {};
let simulationHistoryCleared = true;

function getNumber(id) {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
}
function money(value) {
  if (!Number.isFinite(Number(value))) return '-';
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 2, useGrouping: false });
}
function parseDate(value) {
  if (!value) return null;
  let year, month, day;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) [year, month, day] = value.split('-').map(Number);
  else if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) [day, month, year] = value.split('/').map(Number);
  else return null;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function getDateValue(id) {
  const date = parseDate($(id).value.trim());
  return date ? dateString(date) : '';
}
function setDateInput(id, value) {
  const date = parseDate(value);
  $(id).value = date ? `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}` : '';
  const picker = $('datePicker' + id.replace('date', ''));
  if (picker) picker.value = date ? dateString(date) : '';
}
function addCalendarDays(value, days) {
  const date = parseDate(value);
  if (!date) return null;
  date.setDate(date.getDate() + days);
  return dateString(date);
}
function displayDate(value) {
  const date = parseDate(value);
  return date ? `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}` : '-';
}
function getDcaPercent() { return getNumber('dcaPercent'); }
function getDcaDays() { return getNumber('dcaDays'); }
function getVolumePerAccount() {
  const balance = campaign ? campaign.settings.balance : getNumber('balance');
  const leverage = campaign ? campaign.settings.leverage : getNumber('leverage');
  return balance > 0 && leverage > 0 ? balance * leverage / 3 : 0;
}
function updateVolume() {
  const defaultVolume = getVolumePerAccount();
  [1, 2, 3].forEach(account => {
    const input = $('volume' + account);
    input.value = defaultVolume > 0 ? money(defaultVolume) : '';
    if (campaign?.accounts?.[account]) campaign.accounts[account].volume = defaultVolume;
  });
}
function getDcaPrice(entryPrice, direction, percent) {
  const rawPrice = direction === 'LONG' ? entryPrice * (1 - percent / 100) : entryPrice * (1 + percent / 100);
  return Math.round(rawPrice / 50) * 50;
}
function saveCampaign() { localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign)); }

function normalizeTradingSettings(value) {
  if (!value || typeof value !== 'object') return null;
  const balance = Number(value.balance), leverage = Number(value.leverage);
  const dcaPercent = Number(value.dcaPercent), dcaDays = Number(value.dcaDays);
  const direction = value.direction === 'SHORT' ? 'SHORT' : 'LONG';
  if (!(balance > 0) || !(leverage > 0) || !(dcaPercent > 0 && dcaPercent < 100) || !Number.isInteger(dcaDays) || dcaDays < 0) return null;
  return { balance, leverage, direction, dcaPercent, dcaDays };
}
function readTradingSettings() {
  return normalizeTradingSettings({
    balance: getNumber('balance'), leverage: getNumber('leverage'),
    direction: $('direction').value, dcaPercent: getDcaPercent(), dcaDays: getDcaDays()
  });
}
function loadTradingSettingsHistory() {
  try {
    const records = JSON.parse(localStorage.getItem(TRADING_SETTINGS_HISTORY_KEY) || '[]');
    const latestRecords = Array.isArray(records)
      ? records.filter(record => normalizeTradingSettings(record)).slice(0, 2)
      : [];
    // Enforce the two-record limit for existing browser storage as well.
    localStorage.setItem(TRADING_SETTINGS_HISTORY_KEY, JSON.stringify(latestRecords));
    return latestRecords;
  } catch (_) { return []; }
}
let tradingSettingsHistory = loadTradingSettingsHistory();
function sameTradingSettings(a, b) {
  const left = normalizeTradingSettings(a), right = normalizeTradingSettings(b);
  return Boolean(left && right) && ['balance','leverage','direction','dcaPercent','dcaDays'].every(key => left[key] === right[key]);
}
function renderTradingSettingsHistory() {
  const body = $('tradingSettingsHistoryBody');
  if (!body) return;
  body.replaceChildren();
  if (!tradingSettingsHistory.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5; cell.className = 'settings-history-empty';
    cell.textContent = 'No trading settings history yet.'; row.appendChild(cell); body.appendChild(row); return;
  }
  tradingSettingsHistory.forEach(record => {
    const row = document.createElement('tr');
    const values = [
      new Date(record.updatedAt).toLocaleString('vi-VN'),
      Number(record.balance).toLocaleString('en-US', { maximumFractionDigits: 2 }),
      `${record.leverage}x`, `${record.dcaPercent}%`, `${record.dcaDays} days`
    ];
    values.forEach(value => { const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell); });
    body.appendChild(row);
  });
}
function saveTradingSettingsHistory(settings = readTradingSettings(), force = false) {
  if (!settings) return false;
  const latest = tradingSettingsHistory[0];
  if (!force && latest && sameTradingSettings(latest, settings)) return false;
  const record = { ...settings, updatedAt: new Date().toISOString() };
  tradingSettingsHistory.unshift(record);
  tradingSettingsHistory = tradingSettingsHistory.slice(0, 2);
  try {
    localStorage.setItem(TRADING_SETTINGS_HISTORY_KEY, JSON.stringify(tradingSettingsHistory));
    renderTradingSettingsHistory();
    return true;
  } catch (error) {
    tradingSettingsHistory.shift();
    console.error('Unable to save Trading Setting History:', error);
    return false;
  }
}
function applyTradingSettings(settings) {
  const normalized = normalizeTradingSettings(settings);
  if (!normalized) return false;
  $('balance').value = normalized.balance;
  $('leverage').value = normalized.leverage;
  $('direction').value = normalized.direction;
  $('dcaPercent').value = normalized.dcaPercent;
  $('dcaDays').value = normalized.dcaDays;
  return true;
}

function renderSimulationHistory() {
  const body = $('simulationHistoryBody');
  if (!body) return;
  body.replaceChildren();
  if (simulationHistoryCleared) return;
  const historyCampaign = campaign;
  const settings = historyCampaign?.settings;
  const accounts = historyCampaign?.accounts || {};
  const projected = {};
  if (settings && accounts[1]?.entry && accounts[1]?.date) {
    projected[2] = {
      entry: getDcaPrice(accounts[1].entry, settings.direction, settings.dcaPercent),
      date: addCalendarDays(accounts[1].date, settings.dcaDays)
    };
    const previous = accounts[2]?.entry && accounts[2]?.date ? accounts[2] : projected[2];
    if (previous?.entry && previous?.date) {
      projected[3] = {
        entry: getDcaPrice(previous.entry, settings.direction, settings.dcaPercent),
        date: addCalendarDays(previous.date, settings.dcaDays)
      };
    }
  }
  const currentPrice = settings ? Number(settings.currentPrice) : 0;
  [1, 2, 3].forEach(accountNo => {
    const account = accounts[accountNo];
    const dca = projected[accountNo];
    const row = document.createElement('tr');
    if (!account?.entry || !account?.date) row.className = 'simulation-not-saved';
    let unrealizedPnl = null;
    if (settings && account?.entry > 0 && Number(account.volume) > 0 && currentPrice > 0) {
      const priceChange = settings.direction === 'LONG'
        ? (currentPrice - account.entry) / account.entry
        : (account.entry - currentPrice) / account.entry;
      unrealizedPnl = Number(account.volume) * priceChange;
    }
    const dateValue = getDateValue('date' + accountNo);
    const values = [
      [`Account ${accountNo}`, 'Account'],
      [account?.entry ? money(account.entry) : '—', 'Entry Price'],
      [Number(account?.volume) > 0 ? money(account.volume) : '—', 'Volume (USD)'],
      [dateValue ? displayDate(dateValue) : '—', 'DCA Date'],
      [dca?.entry != null ? money(dca.entry) : '—', 'DCA Price'],
      [unrealizedPnl != null ? `${unrealizedPnl >= 0 ? '+' : ''}${money(unrealizedPnl)}` : '—', 'Unrealized PnL (USD)'],
      [accountSavedAt[accountNo] ? new Date(accountSavedAt[accountNo]).toLocaleString() : '—', 'Last Updated']
    ];
    values.forEach(([value, label], index) => {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.textContent = value;
      if (index === 5 && unrealizedPnl != null && unrealizedPnl !== 0) cell.classList.add(unrealizedPnl > 0 ? 'positive' : 'negative');
      row.appendChild(cell);
    });
    body.appendChild(row);
  });
}
function saveSimulationHistory(updatedAccounts = [1, 2, 3]) {
  if (!campaign) return false;
  const now = new Date().toISOString();
  simulationHistoryCleared = false;
  updatedAccounts.forEach(accountNo => {
    if (accountNo >= 1 && accountNo <= 3) accountSavedAt[accountNo] = now;
  });
  simulationSavedAt = now;
  try {
    localStorage.setItem(SIMULATION_HISTORY_KEY, JSON.stringify({ savedAt: simulationSavedAt, accountSavedAt }));
    saveCampaign();
    renderSimulationHistory();
    return true;
  } catch (error) {
    console.error('Unable to save Simulation History:', error);
    return false;
  }
}
function loadSimulationHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(SIMULATION_HISTORY_KEY) || 'null');
    if (!saved) return;
    simulationSavedAt = saved.savedAt || null;
    simulationHistoryCleared = false;
    accountSavedAt = saved.accountSavedAt || {};
  } catch (error) {
    console.error('Cannot load Simulation History:', error);
  }
}
function clearSimulationHistory() {
  simulationHistoryCleared = true;
  simulationSavedAt = null;
  accountSavedAt = {};
  localStorage.removeItem(SIMULATION_HISTORY_KEY);
  const latest = tradingSettingsHistory[0];
  if (latest) {
    applyTradingSettings(latest);
    if (campaign) {
      campaign.settings = { ...campaign.settings, ...normalizeTradingSettings(latest) };
      saveCampaign();
    }
  }
  calculate();
  renderSimulationHistory();
}
function normalizeCampaign(data) {
  if (!data || !data.accounts || !data.accounts[1]) return null;
  const oldSettings = data.settings || {};
  const balance = Number(oldSettings.balance) > 0 ? Number(oldSettings.balance) : DEFAULT_BALANCE;
  const leverage = Number(oldSettings.leverage) > 0 ? Number(oldSettings.leverage) : 3;
  const settings = {
    balance, leverage, direction: oldSettings.direction || 'LONG',
    dcaPercent: Number(oldSettings.dcaPercent) > 0 ? Number(oldSettings.dcaPercent) : 5,
    dcaDays: Number.isInteger(Number(oldSettings.dcaDays)) && Number(oldSettings.dcaDays) >= 0 ? Number(oldSettings.dcaDays) : 3,
    currentPrice: Number(oldSettings.currentPrice) > 0 ? Number(oldSettings.currentPrice) : 50000
  };
  const accounts = {};
  [1, 2, 3].forEach(n => {
    const old = data.accounts[n] || {};
    let date = old.date;
    if (typeof date === 'number' && Number.isFinite(date)) date = dateString(new Date(date));
    if (typeof date === 'string' && date.includes('T')) date = date.slice(0, 10);
    accounts[n] = {
      entry: Number(old.entry) > 0 ? Number(old.entry) : null,
      date: parseDate(date) ? date : null,
      volume: balance * leverage / 3
    };
  });
  if (!accounts[1].entry || !accounts[1].date) return null;
  return { settings, accounts };
}
function loadCampaign() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    campaign = normalizeCampaign(saved);
    loadSimulationHistory();
    if (campaign) saveCampaign();
  } catch (error) {
    console.error('Cannot load saved Campaign:', error);
    campaign = null;
  }
}

function showFieldError(id, message) {
  $(id).classList.add('input-error');
  const error = $(id + 'Error');
  if (error) error.textContent = message;
}
function clearFieldError(id) {
  $(id).classList.remove('input-error');
  const error = $(id + 'Error');
  if (error) error.textContent = '';
}
function setDateControlsEnabled(account, enabled) {
  $('date' + account).disabled = !enabled;
  $('dateButton' + account).disabled = !enabled;
  $('datePicker' + account).disabled = !enabled;
}
function setAccountButtonState(account, editing) {
  const button = $('input' + account);
  button.textContent = editing ? 'Calculate' : 'Input';
  button.classList.toggle('success-btn', editing);
  button.dataset.editing = editing ? 'true' : 'false';
}
function setAccountConfigEnabled(account, enabled) {
  $('volume' + account).disabled = true;
}
function resetAccount(account, clearEntry = true) {
  if (!campaign) return;
  const old = campaign.accounts[account] || {};
  campaign.accounts[account] = { entry: clearEntry ? null : old.entry, date: null, volume: old.volume || getVolumePerAccount() };
  if (clearEntry) $('entry' + account).value = '';
  setDateInput('date' + account, '');
  $('entry' + account).disabled = true;
  setDateControlsEnabled(account, false);
  setAccountButtonState(account, false);
  setAccountConfigEnabled(account, false);
  clearFieldError('entry' + account);
  clearFieldError('date' + account);
}
function calculateDcaRow(account, previous) {
  if (!previous?.entry || !previous?.date) {
    $('trigger' + account).textContent = '-';
    if ($('input' + account).dataset.editing !== 'true') setDateInput('date' + account, '');
    return null;
  }
  const trigger = getDcaPrice(previous.entry, campaign.settings.direction, campaign.settings.dcaPercent);
  const eligibleDate = addCalendarDays(previous.date, campaign.settings.dcaDays);
  $('trigger' + account).textContent = money(trigger);
  const actual = campaign.accounts[account];
  if ($('input' + account).dataset.editing !== 'true') {
    if (actual?.entry && actual?.date) {
      $('entry' + account).value = actual.entry;
      setDateInput('date' + account, actual.date);
    } else {
      // Show the projected DCA date in this Account's Entry Date field until an actual date is entered.
      setDateInput('date' + account, eligibleDate);
    }
  }
  return { entry: trigger, date: eligibleDate };
}
function syncActionStates() {
  if (!campaign) {
    [2, 3].forEach(n => {
      $('input' + n).disabled = true;
      setAccountButtonState(n, false);
      $('entry' + n).disabled = true;
      setDateControlsEnabled(n, false);
      setAccountConfigEnabled(n, false);
    });
    return;
  }
  [2, 3].forEach(n => {
    const editing = $('input' + n).dataset.editing === 'true';
    $('entry' + n).disabled = !editing;
    setDateControlsEnabled(n, editing);
    setAccountConfigEnabled(n, editing);
  });
  $('input2').disabled = false;
  $('input3').disabled = $('input2').dataset.editing === 'true' || !campaign.accounts[2]?.entry || !campaign.accounts[2]?.date;
}
let tradingSettingsUnlocked = false;
function setCampaignControls(locked) {
  $('leverage').disabled = !tradingSettingsUnlocked;
  $('direction').disabled = !tradingSettingsUnlocked;
  $('dcaPercent').disabled = !tradingSettingsUnlocked;
  $('dcaDays').disabled = !tradingSettingsUnlocked;
  $('settingsButton').textContent = tradingSettingsUnlocked ? 'Lock Settings' : 'Edit Settings';
  $('settingsButton').setAttribute('aria-pressed', tradingSettingsUnlocked ? 'true' : 'false');
}
function toggleTradingSettings() {
  tradingSettingsUnlocked = !tradingSettingsUnlocked;
  setCampaignControls(Boolean(campaign));
}
function calculate() {
  updateVolume();
  if (!campaign) {
    setCampaignControls(false);
    [2, 3].forEach(n => {
      $('trigger' + n).textContent = '-';
    });
    syncActionStates();
    updatePnl();
    return;
  }
  setCampaignControls(true);
  $('balance').value = campaign.settings.balance;
  $('leverage').value = campaign.settings.leverage;
  $('direction').value = campaign.settings.direction;
  $('dcaPercent').value = campaign.settings.dcaPercent;
  $('dcaDays').value = campaign.settings.dcaDays;
  $('currentPrice').value = campaign.settings.currentPrice || 50000;
  $('entry1').value = campaign.accounts[1].entry;
  setDateInput('date1', campaign.accounts[1].date);
  const projected2 = calculateDcaRow(2, campaign.accounts[1]);
  const previous3 = campaign.accounts[2]?.entry && campaign.accounts[2]?.date ? campaign.accounts[2] : projected2;
  const projected3 = calculateDcaRow(3, previous3);
  syncActionStates();
  updatePnl();
}
function openDatePicker(account) {
  const picker = $('datePicker' + account);
  if (!picker || $('date' + account).disabled) return;
  picker.removeAttribute('max');
  if (typeof picker.showPicker === 'function') picker.showPicker(); else picker.click();
}
function handleDatePickerChange(account) {
  const picker = $('datePicker' + account);
  if (!picker.value) return;
  setDateInput('date' + account, picker.value);
  clearFieldError('date' + account);
}
function startCampaign() {
  const balance = getNumber('balance'), leverage = getNumber('leverage'), entry = getNumber('entry1'), date = getDateValue('date1');
  ['balance', 'leverage', 'currentPrice', 'entry1', 'date1'].forEach(clearFieldError);
  let valid = true;
  if (balance <= 0) { showFieldError('balance', 'Balance must be greater than zero.'); valid = false; }
  if (leverage <= 0) { showFieldError('leverage', 'Leverage must be greater than zero.'); valid = false; }
  if (getNumber('currentPrice') <= 0) { showFieldError('currentPrice', 'Current Price is required.'); valid = false; }
  if (entry <= 0) { showFieldError('entry1', 'Entry Price is required.'); valid = false; }
  if (!parseDate(date)) { showFieldError('date1', 'DCA Date is required. Please choose a valid date.'); valid = false; }
  if (getDcaPercent() <= 0 || getDcaPercent() >= 100) { $('dcaPercent').focus(); valid = false; }
  if (!Number.isInteger(getDcaDays()) || getDcaDays() < 0) { $('dcaDays').focus(); valid = false; }
  if (!valid) return;

  const defaultVolume = balance * leverage / 3;
  const volumes = [defaultVolume, defaultVolume, defaultVolume];
  if (!Number.isFinite(defaultVolume) || defaultVolume <= 0) {
    alert('Please enter a valid Balance and Leverage.');
    return;
  }
  accountSavedAt = {};
  campaign = {
    settings: { balance, leverage, direction: $('direction').value, dcaPercent: getDcaPercent(), dcaDays: getDcaDays(), currentPrice: getNumber('currentPrice') },
    accounts: {
      1: { entry, date, volume: volumes[0] },
      2: { entry: null, date: null, volume: volumes[1] },
      3: { entry: null, date: null, volume: volumes[2] }
    }
  };
  [2, 3].forEach(n => {
    $('entry' + n).value = '';
    setDateInput('date' + n, '');
    setAccountButtonState(n, false);
    $('entry' + n).disabled = true;
    setDateControlsEnabled(n, false);
    setAccountConfigEnabled(n, false);
    clearFieldError('entry' + n);
    clearFieldError('date' + n);
  });
  saveCampaign();
  saveTradingSettingsHistory();
  calculate();
  saveSimulationHistory([1]);
}
function handleAccountAction(account) {
  if ($('input' + account).dataset.editing === 'true') saveEntry(account);
  else enableInput(account);
}
function enableInput(account) {
  if (!campaign) return;
  if (account > 1 && (!campaign.accounts[account - 1]?.entry || !campaign.accounts[account - 1]?.date)) return;
  if (account === 2) resetAccount(3, true);

  $('entry' + account).disabled = false;
  setDateControlsEnabled(account, true);
  if (campaign.accounts[account]?.entry) $('entry' + account).value = campaign.accounts[account].entry;
  else $('entry' + account).value = '';
  if (campaign.accounts[account]?.date) setDateInput('date' + account, campaign.accounts[account].date);
  else {
    // Keep the projected DCA date already displayed in the Entry Date field.
    const projectedDate = getDateValue('date' + account);
    setDateInput('date' + account, projectedDate);
  }
  setAccountButtonState(account, true);
  setAccountConfigEnabled(account, true);
  clearFieldError('entry' + account);
  clearFieldError('date' + account);
  saveCampaign();
  calculate();
  $('entry' + account).focus();
}
function validateEntryAgainstDca(account) {
  const entry = getNumber('entry' + account);
  const previous = campaign?.accounts?.[account - 1];
  if (!campaign || !previous?.entry) { clearFieldError('entry' + account); return true; }
  const trigger = getDcaPrice(previous.entry, campaign.settings.direction, campaign.settings.dcaPercent);
  const invalid = campaign.settings.direction === 'LONG' ? entry > trigger : entry < trigger;
  if (entry > 0 && invalid) {
    const relation = campaign.settings.direction === 'LONG' ? 'less than or equal to' : 'greater than or equal to';
    showFieldError('entry' + account, `Entry Price must be ${relation} DCA Price (${money(trigger)}).`);
    return false;
  }
  clearFieldError('entry' + account);
  return true;
}
function saveEntry(account) {
  if (!campaign) return;
  const entry = getNumber('entry' + account);
  const date = getDateValue('date' + account);
  const previous = campaign.accounts[account - 1];
  clearFieldError('entry' + account);
  clearFieldError('date' + account);
  if (!previous?.entry || !previous?.date) { alert(`Please save Account ${account - 1} before Account ${account}.`); return; }
  if (entry <= 0) { showFieldError('entry' + account, 'Entry Price is required.'); $('entry' + account).focus(); return; }
  if (!parseDate(date)) { showFieldError('date' + account, 'DCA Date is required. Please choose a valid date.'); $('date' + account).focus(); return; }
  if (!validateEntryAgainstDca(account)) { $('entry' + account).focus(); return; }

  const eligibleDate = addCalendarDays(previous.date, campaign.settings.dcaDays);
  if (date < eligibleDate) {
    showFieldError('date' + account, `DCA Date must be on or after ${displayDate(eligibleDate)} (${campaign.settings.dcaDays} calendar days).`);
    $('date' + account).focus();
    return;
  }
  const volume = getVolumePerAccount();
  if (volume <= 0) { alert('Please enter a valid Balance and Leverage.'); return; }
  campaign.accounts[account] = { entry, date, volume };
  setAccountButtonState(account, false);
  setAccountConfigEnabled(account, false);
  if (account === 2) { resetAccount(3, true); delete accountSavedAt[3]; }
  saveCampaign();
  calculate();
  saveSimulationHistory([account]);
}
function updatePnl() {
  renderSimulationHistory();
}
function updateDcaSettings() {
  const percent = getDcaPercent(), days = getDcaDays();
  if (percent <= 0 || percent >= 100 || !Number.isInteger(days) || days < 0) return;
  if (!campaign) { saveTradingSettingsHistory(); calculate(); return; }
  campaign.settings.dcaPercent = percent;
  campaign.settings.dcaDays = days;
  saveCampaign();
  saveTradingSettingsHistory();
  calculate();
  if (!simulationHistoryCleared) saveSimulationHistory([]);
}
function resetCampaign() {
  // Reset only the configurable strategy settings; preserve Balance, Current Price and Account entries.
  $('leverage').value = '3';
  $('direction').value = 'LONG';
  $('dcaPercent').value = '5';
  $('dcaDays').value = '3';
  tradingSettingsUnlocked = false;
  if (campaign) {
    campaign.settings.leverage = 3;
    campaign.settings.direction = 'LONG';
    campaign.settings.dcaPercent = 5;
    campaign.settings.dcaDays = 3;
    campaign.settings.balance = getNumber('balance');
    campaign.settings.currentPrice = getNumber('currentPrice');
    updateVolume();
    saveCampaign();
  }
  setCampaignControls(Boolean(campaign));
  saveTradingSettingsHistory();
  calculate();
  if (!simulationHistoryCleared && campaign) saveSimulationHistory([]);
}

['balance', 'leverage', 'direction', 'currentPrice'].forEach(id => {
  $(id).addEventListener('input', () => {
    if (campaign && ['leverage', 'direction'].includes(id) && !tradingSettingsUnlocked) return;
    if (campaign && id === 'balance' && getNumber('balance') > 0) campaign.settings.balance = getNumber('balance');
    if (campaign && id === 'leverage' && getNumber('leverage') > 0) campaign.settings.leverage = getNumber('leverage');
    if (campaign && id === 'direction') campaign.settings.direction = $('direction').value;
    if (campaign && id === 'currentPrice' && getNumber('currentPrice') > 0) campaign.settings.currentPrice = getNumber('currentPrice');
    updateVolume();
    calculate();
  });
  $(id).addEventListener('change', () => {
    if (campaign) {
      if (id === 'balance' && getNumber('balance') > 0) campaign.settings.balance = getNumber('balance');
      if (id === 'currentPrice' && getNumber('currentPrice') > 0) campaign.settings.currentPrice = getNumber('currentPrice');
      if (id === 'leverage' && tradingSettingsUnlocked && getNumber('leverage') > 0) campaign.settings.leverage = getNumber('leverage');
      if (id === 'direction' && tradingSettingsUnlocked) campaign.settings.direction = $('direction').value;
      updateVolume();
      saveCampaign();
    }
    if (['balance', 'leverage', 'direction'].includes(id)) saveTradingSettingsHistory();
    calculate();
    if (campaign && !simulationHistoryCleared) saveSimulationHistory([]);
  });
});
['dcaPercent', 'dcaDays'].forEach(id => {
  $(id).addEventListener('change', updateDcaSettings);
  $(id).addEventListener('input', () => { if (!campaign) calculate(); });
});
[1, 2, 3].forEach(n => $('datePicker' + n).addEventListener('change', () => handleDatePickerChange(n)));
$('balance').addEventListener('input', () => clearFieldError('balance'));
$('leverage').addEventListener('input', () => clearFieldError('leverage'));
$('currentPrice').addEventListener('input', () => clearFieldError('currentPrice'));
$('entry1').addEventListener('input', () => clearFieldError('entry1'));
[2, 3].forEach(n => $('entry' + n).addEventListener('input', () => validateEntryAgainstDca(n)));
$('clearSimulationHistoryButton').addEventListener('click', clearSimulationHistory);
[1, 2, 3].forEach(n => $('date' + n).addEventListener('input', () => clearFieldError('date' + n)));

// Restore saved settings and simulation on every page visit.
loadCampaign();
if (campaign) {
  // The active simulation remains aligned with the latest saved Trading Setting.
  if (tradingSettingsHistory.length) {
    const latest = normalizeTradingSettings(tradingSettingsHistory[0]);
    if (latest) campaign.settings = { ...campaign.settings, ...latest };
  } else {
    applyTradingSettings(campaign.settings);
    saveTradingSettingsHistory();
  }
  applyTradingSettings(campaign.settings);
  updateVolume();
  tradingSettingsUnlocked = false;
  saveCampaign();
  calculate();
  renderSimulationHistory();
} else {
  const latestSettings = tradingSettingsHistory[0] || { balance: 2000, leverage: 3, direction: 'LONG', dcaPercent: 5, dcaDays: 3 };
  applyTradingSettings(latestSettings);
  $('currentPrice').value = '50000';
  setDateInput('date1', dateString(new Date()));
  setCampaignControls(false);
  if (!tradingSettingsHistory.length) saveTradingSettingsHistory();
  calculate();
  renderSimulationHistory();
}
renderTradingSettingsHistory();
