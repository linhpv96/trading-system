'use strict';
const STORAGE_KEY = 'btc-trading-system-v5';
const LEGACY_STORAGE_KEYS = ['btc-trading-system-v4', 'btc-trading-system-v3'];
const SIMULATION_HISTORY_KEY = 'btc-trading-system-entry-simulation-history-v1';
const TRADING_SETTINGS_HISTORY_KEY = 'btc-trading-system-trading-settings-history-v1';
const DEFAULT_BALANCE = 1000;
const MARKET_PRICE_KEY = 'btc-trading-system-entry-market-prices-v1';
const MARKET_PRICE_REFRESH_MS = 30_000;
const OKX_TICKER_BASES = ['https://openapi.okx.com', 'https://www.okx.com'];
const ASSETS = ['BTC', 'ETH', 'XAU'];
const OKX_INSTRUMENTS = { BTC: 'BTC-USDT-SWAP', ETH: 'ETH-USDT-SWAP', XAU: 'XAU-USDT-SWAP' };
let selectedAsset = 'BTC';
let marketPrices = { BTC: 0, ETH: 0, XAU: 0 };
let marketPriceUpdatedAt = { BTC: null, ETH: null, XAU: null };
let marketPriceStatuses = Object.fromEntries(ASSETS.map(asset => [asset, { state: 'loading', message: 'Đang kết nối OKX…' }]));
let marketPriceRequest = null;
const marketPriceRequests = Object.create(null);
const $ = id => document.getElementById(id);
let campaign = null;
let simulationHistory = [];
let tradingSettingsUnlocked = false;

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
// Open the browser's native date picker from the visible calendar button.
function openDatePicker(account) {
  const picker = $('datePicker' + account);
  if (!picker || picker.disabled) return;
  try {
    if (typeof picker.showPicker === 'function') picker.showPicker();
    else {
      picker.focus({ preventScroll: true });
      picker.click();
    }
  } catch (error) {
    // Some browsers reject showPicker() for visually hidden inputs; click is the fallback.
    try { picker.focus(); picker.click(); }
    catch (fallbackError) { console.warn('Unable to open date picker.', fallbackError || error); }
  }
}
function handleDatePickerChange(account) {
  const picker = $('datePicker' + account);
  const date = picker ? parseDate(picker.value) : null;
  if (!date) return;
  const selectedDate = dateString(date);
  setDateInput('date' + account, selectedDate);
  // Keep the visible field and active Campaign in sync. calculate() must not
  // restore the previous saved date after a native date-picker change.
  if (account === 1 && campaign?.accounts?.[1]) {
    campaign.accounts[1].date = selectedDate;
    saveCampaign();
  }
  clearFieldError('date' + account);
  calculate();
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
  // Keep asset-agnostic precision; a fixed $50 tick is inappropriate for ETH and XAU.
  return Number(rawPrice.toFixed(2));
}
function saveCampaign() { localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign)); }

function normalizeTradingSettings(value) {
  if (!value || typeof value !== 'object') return null;
  const balance = Number(value.balance), leverage = Number(value.leverage);
  const dcaPercent = Number(value.dcaPercent), dcaDays = Number(value.dcaDays);
  const direction = value.direction === 'SHORT' ? 'SHORT' : 'LONG';
  const asset = ASSETS.includes(value.asset) ? value.asset : 'BTC';
  if (!(balance > 0) || !(leverage > 0) || !(dcaPercent > 0 && dcaPercent < 100) || !Number.isInteger(dcaDays) || dcaDays < 0) return null;
  return { balance, leverage, direction, dcaPercent, dcaDays, asset };
}
function readTradingSettings() {
  return normalizeTradingSettings({
    balance: getNumber('balance'), leverage: getNumber('leverage'),
    direction: $('direction').value, dcaPercent: getDcaPercent(), dcaDays: getDcaDays(), asset: $('asset').value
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
  return Boolean(left && right) && ['balance','leverage','direction','dcaPercent','dcaDays','asset'].every(key => left[key] === right[key]);
}
function renderTradingSettingsHistory() {
  const body = $('tradingSettingsHistoryBody');
  if (!body) return;
  body.replaceChildren();
  if (!tradingSettingsHistory.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6; cell.className = 'settings-history-empty';
    cell.textContent = 'No trading settings history yet.'; row.appendChild(cell); body.appendChild(row); return;
  }
  tradingSettingsHistory.forEach(record => {
    const row = document.createElement('tr');
    const values = [
      Number(record.balance).toLocaleString('en-US', { maximumFractionDigits: 2 }),
      record.asset || 'BTC', `${record.leverage}x`, record.direction || 'LONG', `${record.dcaPercent}%`, `${record.dcaDays}`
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
  $('asset').value = normalized.asset;
  selectedAsset = normalized.asset;
  $('balance').value = normalized.balance;
  $('leverage').value = normalized.leverage;
  $('direction').value = normalized.direction;
  $('dcaPercent').value = normalized.dcaPercent;
  $('dcaDays').value = normalized.dcaDays;
  return true;
}
function setCampaignControls(locked) {
  const disabled = Boolean(locked) && !tradingSettingsUnlocked;
  ['balance', 'asset', 'leverage', 'direction', 'dcaPercent', 'dcaDays'].forEach(id => {
    $(id).disabled = disabled;
  });
  const button = $('settingsButton');
  button.textContent = tradingSettingsUnlocked ? 'Save Settings' : 'Edit Settings';
  button.setAttribute('aria-pressed', tradingSettingsUnlocked ? 'true' : 'false');
}
function toggleTradingSettings() {
  if (tradingSettingsUnlocked) {
    const settings = readTradingSettings();
    if (!settings) {
      alert('Please check Balance, Leverage, DCA Deviation and Days Elapsed.');
      return;
    }
    if (campaign) {
      campaign.settings = {
        ...campaign.settings,
        ...settings,
        currentPrice: Number(marketPrices[settings.asset]) || campaign.settings.currentPrice || 0
      };
      selectedAsset = settings.asset;
      $('currentPrice').value = Number(marketPrices[selectedAsset]) || '';
      saveCampaign();
      fetchEntryMarketPrice(selectedAsset);
      calculate();
    }
    saveTradingSettingsHistory(settings, true);
    tradingSettingsUnlocked = false;
  } else {
    tradingSettingsUnlocked = true;
  }
  setCampaignControls(Boolean(campaign));
}

function getProjectedAccounts(snapshot) {
  const settings = snapshot.settings;
  const first = snapshot.account1;
  const dca2 = getDcaPrice(first.entry, settings.direction, settings.dcaPercent);
  const date2 = addCalendarDays(first.date, settings.dcaDays);
  const dca3 = getDcaPrice(dca2, settings.direction, settings.dcaPercent);
  const date3 = addCalendarDays(date2, settings.dcaDays);
  const volume = Number(first.volume) || settings.balance * settings.leverage / 3;
  return [
    { account: 'A1', price: first.entry, date: first.date, volume, kind: 'Entry' },
    { account: 'A2', price: dca2, date: date2, volume, kind: 'DCA' },
    { account: 'A3', price: dca3, date: date3, volume, kind: 'DCA' }
  ];
}
function updateSimulationMarketContext() {
  const settings = campaign?.settings;
  const asset = settings?.asset || selectedAsset;
  const price = Number(marketPrices[asset] || settings?.currentPrice) || 0;
  const context = $('simulationMarketContext');
  if (context) context.textContent = `${asset}: ${price > 0 ? `${money(price)} USD` : '—'}`;
}
function renderSimulationHistory() {
  const body = $('simulationHistoryBody');
  if (!body) return;
  body.replaceChildren();
  updateSimulationMarketContext();
  simulationHistory.forEach(record => {
    const row = document.createElement('tr');
    // History stores and displays only the original A1 inputs. A2/A3 are
    // projections and remain calculated in Account Simulation from A1.
    const values = [
      [record.settings.asset, 'Asset'],
      [record.settings.direction, 'Direction'],
      [money(record.account1.entry), 'DCA Price'],
      [money(record.account1.volume), 'Volume'],
      [displayDate(record.account1.date), 'DCA Date'],
      [new Date(record.savedAt).toLocaleString('vi-VN'), 'Saved At']
    ];
    const historyCellClasses = [
      'simulation-history-asset', 'simulation-history-direction', 'simulation-history-price',
      'simulation-history-volume', 'simulation-history-date', 'simulation-history-saved-at'
    ];
    values.forEach(([value, label], index) => {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.className = historyCellClasses[index];
      cell.textContent = value;
      row.appendChild(cell);
    });
    const actionCell = document.createElement('td');
    actionCell.dataset.label = 'Action';
    actionCell.className = 'simulation-history-action';
    const useButton = document.createElement('button');
    useButton.type = 'button';
    useButton.className = 'secondary simulation-use-button';
    useButton.textContent = 'Use';
    useButton.addEventListener('click', () => applySimulationSnapshot(record.id));
    actionCell.appendChild(useButton);
    row.appendChild(actionCell);
    body.appendChild(row);
  });
  if (!simulationHistory.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 7;
    cell.className = 'settings-history-empty';
    cell.textContent = 'No simulation history yet.';
    row.appendChild(cell);
    body.appendChild(row);
  }
}
function createSimulationSnapshot() {
  if (!campaign?.accounts?.[1]?.entry || !campaign.accounts[1].date) return null;
  return {
    id: (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    savedAt: new Date().toISOString(),
    settings: {
      balance: campaign.settings.balance,
      leverage: campaign.settings.leverage,
      direction: campaign.settings.direction,
      dcaPercent: campaign.settings.dcaPercent,
      dcaDays: campaign.settings.dcaDays,
      asset: campaign.settings.asset,
      currentPrice: campaign.settings.currentPrice
    },
    account1: {
      entry: Number(campaign.accounts[1].entry),
      date: campaign.accounts[1].date,
      volume: Number(campaign.accounts[1].volume) || getVolumePerAccount()
    }
  };
}
function saveSimulationHistory() {
  const snapshot = createSimulationSnapshot();
  if (!snapshot) return false;
  const previousHistory = simulationHistory.slice();
  // A repeated A1 DCA Price represents the same history item. In that case,
  // refresh only its DCA Date; retain its original settings, volume and Saved At.
  const existing = simulationHistory.find(record =>
    record.settings?.asset === snapshot.settings.asset &&
    record.settings?.direction === snapshot.settings.direction &&
    Number(record.account1?.entry) === Number(snapshot.account1.entry)
  );
  if (existing) {
    existing.account1.date = snapshot.account1.date;
  } else {
    simulationHistory = [snapshot, ...simulationHistory].slice(0, 3);
  }
  try {
    localStorage.setItem(SIMULATION_HISTORY_KEY, JSON.stringify(simulationHistory));
    saveCampaign();
    renderSimulationHistory();
    return true;
  } catch (error) {
    simulationHistory = previousHistory;
    console.error('Unable to save Simulation History:', error);
    return false;
  }
}
function normalizeSimulationSnapshot(record) {
  if (!record || !record.settings || !record.account1) return null;
  const settings = normalizeTradingSettings(record.settings);
  const entry = Number(record.account1.entry);
  const date = record.account1.date;
  if (!settings || !(entry > 0) || !parseDate(date)) return null;
  return {
    id: String(record.id || `${record.savedAt || Date.now()}-${entry}`),
    savedAt: record.savedAt || new Date().toISOString(),
    settings: { ...settings, currentPrice: Number(record.settings.currentPrice) || 0 },
    account1: { entry, date, volume: Number(record.account1.volume) || settings.balance * settings.leverage / 3 }
  };
}
function loadSimulationHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(SIMULATION_HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) simulationHistory = saved.map(normalizeSimulationSnapshot).filter(Boolean).slice(0, 3);
    // Migrate the previously saved single campaign into the new snapshot format.
    if (!simulationHistory.length && campaign?.accounts?.[1]?.entry && campaign.accounts[1].date) {
      const migrated = createSimulationSnapshot();
      if (migrated) simulationHistory = [migrated];
    }
    if (simulationHistory.length) {
      const latest = simulationHistory[0];
      campaign = {
        settings: { ...latest.settings },
        accounts: {
          1: { ...latest.account1 },
          2: { entry: null, date: null, volume: latest.account1.volume },
          3: { entry: null, date: null, volume: latest.account1.volume }
        }
      };
      selectedAsset = latest.settings.asset;
      localStorage.setItem(SIMULATION_HISTORY_KEY, JSON.stringify(simulationHistory));
      saveCampaign();
    }
  } catch (error) {
    console.error('Cannot load Simulation History:', error);
    simulationHistory = [];
  }
}
function applySimulationSnapshot(id) {
  const snapshot = simulationHistory.find(item => item.id === id);
  if (!snapshot) return;
  campaign = {
    settings: { ...snapshot.settings },
    accounts: {
      1: { ...snapshot.account1 },
      2: { entry: null, date: null, volume: snapshot.account1.volume },
      3: { entry: null, date: null, volume: snapshot.account1.volume }
    }
  };
  selectedAsset = snapshot.settings.asset;
  tradingSettingsUnlocked = false;
  applyTradingSettings(snapshot.settings);
  $('entry1').value = snapshot.account1.entry;
  setDateInput('date1', snapshot.account1.date);
  $('currentPrice').value = Number(marketPrices[selectedAsset] || snapshot.settings.currentPrice) || '';
  campaign.settings.currentPrice = Number(marketPrices[selectedAsset] || snapshot.settings.currentPrice) || 0;
  saveCampaign();
  setCampaignControls(true);
  calculate();
  fetchEntryMarketPrice(selectedAsset);
}
function clearSimulationHistory() {
  simulationHistory = [];
  localStorage.removeItem(SIMULATION_HISTORY_KEY);
  localStorage.removeItem(STORAGE_KEY);
  campaign = null;
  tradingSettingsUnlocked = false;
  const latest = tradingSettingsHistory[0] || { balance: 1000, leverage: 3, direction: 'LONG', dcaPercent: 5, dcaDays: 3, asset: 'BTC' };
  applyTradingSettings(latest);
  selectedAsset = latest.asset || 'BTC';
  $('entry1').value = '';
  setDateInput('date1', dateString(new Date()));
  $('currentPrice').value = Number(marketPrices[selectedAsset]) || '';
  setCampaignControls(false);
  calculate();
  renderSimulationHistory();
}
function normalizeCampaign(data) {
  if (!data || !data.accounts || !data.accounts[1]) return null;
  const oldSettings = data.settings || {};
  const balance = Number(oldSettings.balance) > 0 ? Number(oldSettings.balance) : DEFAULT_BALANCE;
  const leverage = Number(oldSettings.leverage) > 0 ? Number(oldSettings.leverage) : 3;
  const settings = {
    asset: ASSETS.includes(oldSettings.asset) ? oldSettings.asset : 'BTC',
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
  selectedAsset = settings.asset;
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
function calculate() {
  updateVolume();
  if (!campaign) {
    setCampaignControls(false);
    $('trigger2').textContent = '-';
    $('trigger3').textContent = '-';
    $('date2').textContent = '-';
    $('date3').textContent = '-';
    updatePnl();
    return;
  }
  setCampaignControls(true);
  $('balance').value = campaign.settings.balance;
  $('leverage').value = campaign.settings.leverage;
  $('direction').value = campaign.settings.direction;
  $('dcaPercent').value = campaign.settings.dcaPercent;
  $('dcaDays').value = campaign.settings.dcaDays;
  $('asset').value = campaign.settings.asset || selectedAsset;
  selectedAsset = campaign.settings.asset || selectedAsset;
  $('currentPrice').value = marketPrices[selectedAsset] > 0 ? marketPrices[selectedAsset] : '';
  $('entry1').value = campaign.accounts[1].entry;
  // Do not overwrite the date selected in the input; the Campaign is the source
  // of truth only after the date-picker handler has synchronized it.
  if (getDateValue('date1') !== campaign.accounts[1].date) {
    setDateInput('date1', campaign.accounts[1].date);
  }
  const dca2 = getDcaPrice(campaign.accounts[1].entry, campaign.settings.direction, campaign.settings.dcaPercent);
  const date2 = addCalendarDays(campaign.accounts[1].date, campaign.settings.dcaDays);
  const dca3 = getDcaPrice(dca2, campaign.settings.direction, campaign.settings.dcaPercent);
  const date3 = addCalendarDays(date2, campaign.settings.dcaDays);
  $('trigger2').textContent = money(dca2);
  $('trigger3').textContent = money(dca3);
  $('date2').textContent = displayDate(date2);
  $('date3').textContent = displayDate(date3);
  $('volume1').value = money(campaign.accounts[1].volume);
  $('volume2').value = money(campaign.accounts[1].volume);
  $('volume3').value = money(campaign.accounts[1].volume);
  updateSimulationMarketContext();
  updatePnl();
}
function startCampaign() {
  const balance = getNumber('balance'), leverage = getNumber('leverage'), entry = getNumber('entry1'), date = getDateValue('date1');
  $('currentPrice').value = Number(marketPrices[$('asset').value]) || '';
  ['balance', 'leverage', 'currentPrice', 'entry1', 'date1'].forEach(clearFieldError);
  let valid = true;
  if (balance <= 0) { showFieldError('balance', 'Balance must be greater than zero.'); valid = false; }
  if (leverage <= 0) { showFieldError('leverage', 'Leverage must be greater than zero.'); valid = false; }
  if (getNumber('currentPrice') <= 0) { showFieldError('currentPrice', 'Current Price is required.'); valid = false; }
  if (entry <= 0) { showFieldError('entry1', 'Entry Price is required.'); valid = false; }
  if (!parseDate(date)) { showFieldError('date1', 'Entry Date is required. Please choose a valid date.'); valid = false; }
  if (getDcaPercent() <= 0 || getDcaPercent() >= 100) { $('dcaPercent').focus(); valid = false; }
  if (!Number.isInteger(getDcaDays()) || getDcaDays() < 0) { $('dcaDays').focus(); valid = false; }
  if (!valid) return;
  const volume = balance * leverage / 3;
  if (!Number.isFinite(volume) || volume <= 0) { alert('Please enter a valid Balance and Leverage.'); return; }
  campaign = {
    settings: { balance, leverage, direction: $('direction').value, dcaPercent: getDcaPercent(), dcaDays: getDcaDays(), asset: $('asset').value, currentPrice: getNumber('currentPrice') },
    accounts: {
      1: { entry, date, volume },
      2: { entry: null, date: null, volume },
      3: { entry: null, date: null, volume }
    }
  };
  selectedAsset = campaign.settings.asset;
  tradingSettingsUnlocked = false;
  saveCampaign();
  saveTradingSettingsHistory();
  setCampaignControls(true);
  calculate();
  saveSimulationHistory();
}
function updatePnl() {
  renderSimulationHistory();
}
function updateDcaSettings() {
  if (campaign && !tradingSettingsUnlocked) return;
  const percent = getDcaPercent(), days = getDcaDays();
  if (percent <= 0 || percent >= 100 || !Number.isInteger(days) || days < 0) return;
  if (!campaign) { saveTradingSettingsHistory(); calculate(); return; }
  campaign.settings.dcaPercent = percent;
  campaign.settings.dcaDays = days;
  saveCampaign();
  saveTradingSettingsHistory();
  calculate();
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
    campaign.settings.asset = selectedAsset;
    updateVolume();
    saveCampaign();
  }
  setCampaignControls(Boolean(campaign));
  saveTradingSettingsHistory();
  calculate();
}

['balance', 'leverage', 'direction'].forEach(id => {
  $(id).addEventListener('input', () => {
    if (campaign && ['balance', 'leverage', 'direction'].includes(id) && !tradingSettingsUnlocked) return;
    if (campaign && id === 'balance' && getNumber('balance') > 0) campaign.settings.balance = getNumber('balance');
    if (campaign && id === 'leverage' && getNumber('leverage') > 0) campaign.settings.leverage = getNumber('leverage');
    if (campaign && id === 'direction') campaign.settings.direction = $('direction').value;
    updateVolume();
    calculate();
  });
  $(id).addEventListener('change', () => {
    if (campaign) {
      if (tradingSettingsUnlocked && id === 'balance' && getNumber('balance') > 0) campaign.settings.balance = getNumber('balance');
      if (tradingSettingsUnlocked && id === 'leverage' && getNumber('leverage') > 0) campaign.settings.leverage = getNumber('leverage');
      if (tradingSettingsUnlocked && id === 'direction') campaign.settings.direction = $('direction').value;
      updateVolume();
      saveCampaign();
    }
    if (['balance', 'leverage', 'direction'].includes(id)) saveTradingSettingsHistory();
    calculate();
  });
});
$('asset').addEventListener('change', () => {
  if (campaign && !tradingSettingsUnlocked) { $('asset').value = campaign.settings.asset; return; }
  selectedAsset = ASSETS.includes($('asset').value) ? $('asset').value : 'BTC';
  $('currentPrice').value = Number(marketPrices[selectedAsset]) || '';
  updateEntryMarketPriceUI(selectedAsset);
  if (campaign && tradingSettingsUnlocked) {
    campaign.settings.asset = selectedAsset;
    campaign.settings.currentPrice = Number(marketPrices[selectedAsset]) || 0;
    saveCampaign();
    calculate();
  }
  fetchEntryMarketPrice(selectedAsset);
  if (!campaign) saveTradingSettingsHistory();
});
['dcaPercent', 'dcaDays'].forEach(id => {
  $(id).addEventListener('change', updateDcaSettings);
  $(id).addEventListener('input', () => { if (!campaign) calculate(); });
});
$('datePicker1').addEventListener('change', () => handleDatePickerChange(1));
$('balance').addEventListener('input', () => clearFieldError('balance'));
$('leverage').addEventListener('input', () => clearFieldError('leverage'));
$('entry1').addEventListener('input', () => clearFieldError('entry1'));
$('clearSimulationHistoryButton').addEventListener('click', clearSimulationHistory);
$('date1').addEventListener('input', () => clearFieldError('date1'));

function loadEntryMarketPriceCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(MARKET_PRICE_KEY) || 'null');
    if (!saved) return;
    marketPrices = { ...marketPrices, ...(saved.prices || {}) };
    marketPriceUpdatedAt = { ...marketPriceUpdatedAt, ...(saved.updatedAt || {}) };
    ASSETS.forEach(asset => {
      if (Number(marketPrices[asset]) > 0) marketPriceStatuses[asset] = { state: 'stale', message: 'Giá đã lưu · đang cập nhật' };
    });
  } catch (error) { console.warn('Cannot load cached OKX prices.', error); }
}
function saveEntryMarketPriceCache() {
  try { localStorage.setItem(MARKET_PRICE_KEY, JSON.stringify({ prices: marketPrices, updatedAt: marketPriceUpdatedAt })); }
  catch (error) { console.warn('Cannot cache OKX prices.', error); }
}
function updateEntryMarketPriceUI(asset) {
  ASSETS.forEach(symbol => {
    const priceNode = $('marketPrice' + symbol);
    const statusNode = $('marketStatus' + symbol);
    const updatedNode = $('marketUpdated' + symbol);
    if (priceNode) priceNode.textContent = Number(marketPrices[symbol]) > 0 ? `${money(marketPrices[symbol])}` : '—';
    if (statusNode) {
      statusNode.className = `market-price-status is-${marketPriceStatuses[symbol].state}`;
      statusNode.textContent = marketPriceStatuses[symbol].message;
    }
    if (updatedNode) updatedNode.textContent = marketPriceUpdatedAt[symbol]
      ? `Updated ${new Date(marketPriceUpdatedAt[symbol]).toLocaleTimeString('vi-VN')}` : 'Chưa có dữ liệu';
  });
  const connectionNode = $('entryMarketConnection');
  const updatedFooter = $('entryMarketUpdated');
  if (connectionNode) {
    const activeStatus = marketPriceStatuses[selectedAsset];
    connectionNode.className = `market-price-connection is-${activeStatus.state}`;
    connectionNode.textContent = activeStatus.state === 'success'
      ? 'OKX'
      : activeStatus.message;
  }
  if (updatedFooter) {
    const latest = ASSETS.map(symbol => marketPriceUpdatedAt[symbol]).filter(Boolean).sort().pop();
    updatedFooter.textContent = latest ? `Updated ${new Date(latest).toLocaleTimeString('vi-VN')}` : 'Updated —';
  }
  if (asset !== selectedAsset) return;
  $('currentPrice').value = Number(marketPrices[asset]) > 0 ? String(marketPrices[asset]) : '';
  const context = $('simulationMarketContext');
  if (context && (!campaign || campaign.settings.asset === asset)) {
    context.textContent = `${asset}: ${Number(marketPrices[asset]) > 0 ? `${money(marketPrices[asset])} USD` : '—'}`;
  }
  if (campaign && campaign.settings.asset === asset && Number(marketPrices[asset]) > 0) {
    campaign.settings.currentPrice = Number(marketPrices[asset]);
    saveCampaign();
    renderSimulationHistory();
  }
}
async function fetchEntryMarketPriceOnce(asset) {
  if (!ASSETS.includes(asset)) return;
  const instrument = OKX_INSTRUMENTS[asset];
  let lastError = null;

  for (const baseUrl of OKX_TICKER_BASES) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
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
      if (!ticker || !Number.isFinite(price) || price <= 0) throw new Error(`Không có giá hợp lệ cho ${instrument}.`);

      marketPrices[asset] = price;
      marketPriceUpdatedAt[asset] = ticker.ts ? new Date(Number(ticker.ts)).toISOString() : new Date().toISOString();
      marketPriceStatuses[asset] = { state: 'success', message: 'Đã kết nối OKX' };
      saveEntryMarketPriceCache();
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      const reason = error.name === 'AbortError' ? 'OKX phản hồi quá thời gian.' : error.message;
      marketPriceStatuses[asset] = {
        state: marketPrices[asset] > 0 ? 'stale' : 'error',
        message: marketPrices[asset] > 0 ? `Lỗi cập nhật · giữ giá gần nhất (${reason})` : `Không lấy được giá · ${reason}`
      };
    } finally {
      window.clearTimeout(timeout);
    }
  }

  if (lastError) console.warn(`Unable to fetch ${asset} price from OKX.`, lastError);
  updateEntryMarketPriceUI(asset);
}

function fetchEntryMarketPrice(asset) {
  if (!ASSETS.includes(asset)) return Promise.resolve();
  if (marketPriceRequests[asset]) return marketPriceRequests[asset];
  marketPriceRequests[asset] = fetchEntryMarketPriceOnce(asset)
    .finally(() => { marketPriceRequests[asset] = null; });
  return marketPriceRequests[asset];
}

async function refreshEntryMarketPrice() {
  if (marketPriceRequest) return marketPriceRequest;
  marketPriceRequest = Promise.all(ASSETS.map(asset => fetchEntryMarketPrice(asset)))
    .finally(() => { marketPriceRequest = null; });
  await marketPriceRequest;
}

// Restore saved settings and simulation on every page visit.
loadEntryMarketPriceCache();
loadCampaign();
if (campaign) {
  if (!tradingSettingsHistory.length) saveTradingSettingsHistory(campaign.settings);
  applyTradingSettings(campaign.settings);
  campaign.settings.currentPrice = Number(marketPrices[campaign.settings.asset]) || campaign.settings.currentPrice || 0;
  updateVolume();
  tradingSettingsUnlocked = false;
  saveCampaign();
  calculate();
  renderSimulationHistory();
} else {
  const latestSettings = tradingSettingsHistory[0] || { balance: 2000, leverage: 3, direction: 'LONG', dcaPercent: 5, dcaDays: 3, asset: 'BTC' };
  applyTradingSettings(latestSettings);
  $('asset').value = selectedAsset;
  $('currentPrice').value = marketPrices[selectedAsset] > 0 ? marketPrices[selectedAsset] : '';
  updateEntryMarketPriceUI(selectedAsset);
  setDateInput('date1', dateString(new Date()));
  setCampaignControls(false);
  if (!tradingSettingsHistory.length) saveTradingSettingsHistory();
  calculate();
  renderSimulationHistory();
}
renderTradingSettingsHistory();
refreshEntryMarketPrice();
window.setInterval(refreshEntryMarketPrice, MARKET_PRICE_REFRESH_MS);
