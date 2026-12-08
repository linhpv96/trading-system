'use strict';
const ALLOCATION_STORAGE_KEY = 'btc-profit-allocation-history-v1';
const ALLOCATION_DRAFT_STORAGE_KEY = 'btc-profit-allocation-draft-v1';
const DEFAULT_REINVESTMENT_RATIO = 50;
const DEFAULT_PERSONAL_RATIO = 30;
let allocationHistory = [];
const $ = id => document.getElementById(id);

function getNumber(id) {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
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
function formatMoney(value, digits = 2) {
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function getReinvestmentRatio() {
  return getNumber('reinvestmentRatio') || DEFAULT_REINVESTMENT_RATIO;
}
function getPersonalRatio() {
  return getNumber('personalRatio') || DEFAULT_PERSONAL_RATIO;
}
function updateComplementaryRatios() {
  $('cashoutRatio').value = String(100 - getReinvestmentRatio());
  $('wifeRatio').value = String(100 - getPersonalRatio());
}
function loadAllocationHistory() {
  try {
    const stored = JSON.parse(localStorage.getItem(ALLOCATION_STORAGE_KEY) || '[]');
    allocationHistory = Array.isArray(stored) ? stored.filter(item => item && Number.isFinite(Number(item.profitUsd))) : [];
  } catch (error) {
    console.error('Cannot load allocation history:', error);
    allocationHistory = [];
  }
  renderAllocationHistory();
}
function saveAllocationHistory() {
  localStorage.setItem(ALLOCATION_STORAGE_KEY, JSON.stringify(allocationHistory));
}
function renderAllocationHistory() {
  const body = $('allocationHistoryBody');
  body.textContent = '';
  if (!allocationHistory.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6;
    cell.className = 'muted';
    cell.textContent = 'No allocation history.';
    row.appendChild(cell);
    body.appendChild(row);
  } else {
    [...allocationHistory].reverse().forEach(item => {
      const row = document.createElement('tr');
      const values = [
        item.timestampLabel,
        formatMoney(item.profitUsd),
        formatMoney(item.reinvestmentUsd),
        formatMoney(item.cashoutVnd, 0),
        formatMoney(item.personalVnd, 0),
        formatMoney(item.wifeVnd, 0)
      ];
      values.forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
  }
  const totals = allocationHistory.reduce((acc, item) => {
    acc.realized += Number(item.profitUsd) || 0;
    acc.reinvestment += Number(item.reinvestmentUsd) || 0;
    acc.personal += Number(item.personalVnd) || 0;
    acc.wife += Number(item.wifeVnd) || 0;
    return acc;
  }, { realized: 0, reinvestment: 0, personal: 0, wife: 0 });
  $('historyTotalRealized').textContent = formatMoney(totals.realized);
  $('historyTotalReinvestment').textContent = formatMoney(totals.reinvestment);
  $('historyTotalPersonal').textContent = formatMoney(totals.personal, 0);
  $('historyTotalWife').textContent = formatMoney(totals.wife, 0);
}
function clearAllocationHistory() {
  if (!allocationHistory.length) return;
  allocationHistory = [];
  saveAllocationHistory();
  renderAllocationHistory();
}
function saveAllocationDraft() {
  sessionStorage.setItem(ALLOCATION_DRAFT_STORAGE_KEY, JSON.stringify({
    availableProfit: $('availableProfit').value,
    exchangeRate: $('exchangeRate').value,
    reinvestmentRatio: $('reinvestmentRatio').value,
    personalRatio: $('personalRatio').value
  }));
}
function applyLatestHistoryProfitAsDefault() {
  if (!allocationHistory.length) return;
  const latest = allocationHistory[allocationHistory.length - 1];
  const latestProfit = Number(latest && latest.profitUsd);
  if (!Number.isFinite(latestProfit) || latestProfit <= 0) return;
  $('availableProfit').value = String(latestProfit);
  clearFieldError('availableProfit');
  if (getNumber('exchangeRate') > 0 && latestProfit > 100) calculateAllocation(false);
}
function loadAllocationDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(ALLOCATION_DRAFT_STORAGE_KEY) || 'null');
    if (!draft) return;
    $('availableProfit').value = draft.availableProfit ?? '';
    $('exchangeRate').value = draft.exchangeRate ?? '26500';
    $('reinvestmentRatio').value = draft.reinvestmentRatio ?? String(DEFAULT_REINVESTMENT_RATIO);
    $('personalRatio').value = draft.personalRatio ?? String(DEFAULT_PERSONAL_RATIO);
    updateComplementaryRatios();
    if (getNumber('availableProfit') > 100 && getNumber('exchangeRate') > 0) {
      calculateAllocation(false);
    }
  } catch (error) {
    console.error('Cannot load Allocation draft:', error);
  }
}
function calculateAllocation(recordHistory = true) {
  const profit = getNumber('availableProfit');
  const exchangeRate = getNumber('exchangeRate');
  const reinvestmentRatio = getReinvestmentRatio();
  const cashoutRatio = 100 - reinvestmentRatio;
  const personalRatio = getPersonalRatio();
  const wifeRatio = 100 - personalRatio;
  clearFieldError('availableProfit');
  clearFieldError('exchangeRate');
  if (profit <= 100) {
    showFieldError('availableProfit', 'Realized Profit must be greater than 100 USD.');
    if (recordHistory) $('availableProfit').focus();
    return false;
  }
  if (exchangeRate <= 0) {
    showFieldError('exchangeRate', 'Exchange Rate must be greater than zero.');
    if (recordHistory) $('exchangeRate').focus();
    return false;
  }

  const reinvestmentUsd = profit * reinvestmentRatio / 100;
  const cashoutUsd = profit - reinvestmentUsd;
  const personalUsd = cashoutUsd * personalRatio / 100;
  const wifeUsd = cashoutUsd - personalUsd;
  const cashoutVnd = cashoutUsd * exchangeRate;
  const personalVnd = personalUsd * exchangeRate;
  const wifeVnd = wifeUsd * exchangeRate;

  updateComplementaryRatios();
  $('allocationReinvestmentUsd').textContent = formatMoney(reinvestmentUsd);
  $('allocationCashoutUsd').textContent = formatMoney(cashoutUsd);
  $('allocationCashoutVnd').textContent = formatMoney(cashoutVnd, 0);
  $('allocationPersonalUsd').textContent = formatMoney(personalUsd);
  $('allocationPersonalVnd').textContent = formatMoney(personalVnd, 0);
  $('allocationWifeUsd').textContent = formatMoney(wifeUsd);
  $('allocationWifeVnd').textContent = formatMoney(wifeVnd, 0);

  if (recordHistory) {
    const now = new Date();
    allocationHistory.push({
      id: `${now.getTime()}-${allocationHistory.length + 1}`,
      timestamp: now.toISOString(),
      timestampLabel: now.toLocaleString('vi-VN'),
      profitUsd: profit,
      reinvestmentRatio,
      cashoutRatio,
      personalRatio,
      wifeRatio,
      reinvestmentUsd,
      cashoutUsd,
      personalUsd,
      wifeUsd,
      cashoutVnd,
      personalVnd,
      wifeVnd,
      exchangeRate
    });
    saveAllocationHistory();
    renderAllocationHistory();
  }
  return true;
}
function handleAllocationInputChange() {
  saveAllocationDraft();
  if (getNumber('availableProfit') > 100 && getNumber('exchangeRate') > 0) {
    calculateAllocation(false);
  }
}

$('availableProfit').addEventListener('input', () => {
  clearFieldError('availableProfit');
  handleAllocationInputChange();
});
$('exchangeRate').addEventListener('input', () => {
  clearFieldError('exchangeRate');
  handleAllocationInputChange();
});
$('reinvestmentRatio').addEventListener('change', () => {
  updateComplementaryRatios();
  handleAllocationInputChange();
});
$('personalRatio').addEventListener('change', () => {
  updateComplementaryRatios();
  handleAllocationInputChange();
});

updateComplementaryRatios();
loadAllocationHistory();
loadAllocationDraft();
applyLatestHistoryProfitAsDefault();
