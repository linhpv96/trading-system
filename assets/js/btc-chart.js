'use strict';
(() => {
  const INSTRUMENT = 'BTC-USDT-SWAP';
  const REST_REFRESH_MS = 5 * 60 * 1000;
  const WS_URL = 'wss://ws.okx.com:8443/ws/v5/business';
  const MAX_HISTORY = 300;
  // Display order: 1H -> 4H -> Daily.
  const TIMEFRAMES = [
    { id: '1H', bar: '1H', channel: 'candle1H', periodMs: 2 * 24 * 60 * 60 * 1000, countId: 'count1H' },
    { id: '4H', bar: '4H', channel: 'candle4H', periodMs: 7 * 24 * 60 * 60 * 1000, countId: 'count4H' },
    { id: '1D', bar: '1D', channel: 'candle1D', periodMs: 30 * 24 * 60 * 60 * 1000, countId: 'count1D' },
  ];
  const $ = (id) => document.getElementById(id);
  const chartError = $('chartError');
  if (!window.LightweightCharts) {
    chartError.hidden = false;
    chartError.textContent = 'Không tải được thư viện biểu đồ. Hãy kiểm tra kết nối Internet và tải lại trang.';
    return;
  }

  const states = new Map();
  let socket = null;
  let restTimer = null;
  let reconnectTimer = null;
  let heartbeatTimer = null;
  let reconnectDelay = 1000;
  let isRestLoading = false;
  let isSyncingCrosshair = false;
  let lastRestSync = null;
  let destroyed = false;

  const formatPrice = value => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
  const formatTime = (date, options = {}) => new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour12: false, ...options,
  }).format(date);
  const setStatus = (label, state) => {
    const el = $('chartStatus');
    el.textContent = label;
    el.classList.toggle('is-connected', state === 'connected');
    el.classList.toggle('is-error', state === 'error');
  };
  const parseRow = row => ({
    time: Math.floor(Number(row[0]) / 1000),
    open: Number(row[1]), high: Number(row[2]), low: Number(row[3]), close: Number(row[4]),
    confirm: String(row[8] ?? '0'),
  });

  function emaPoints(bars, period) {
    if (!bars.length) return [];
    const multiplier = 2 / (period + 1);
    let value = bars[0].close;
    return bars.map((bar, index) => {
      value = index === 0 ? bar.close : (bar.close - value) * multiplier + value;
      return { time: bar.time, value };
    });
  }

  function makeChart(config) {
    const el = $(`chart${config.id}`);
    const chart = LightweightCharts.createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: { background: { type: 'solid', color: '#ffffff' }, textColor: '#667085', attributionLogo: true },
      grid: { vertLines: { color: '#f0f2f5' }, horzLines: { color: '#f0f2f5' } },
      rightPriceScale: { borderColor: '#e5e7eb', scaleMargins: { top: 0.08, bottom: 0.08 } },
      timeScale: { borderColor: '#e5e7eb', timeVisible: true, secondsVisible: false, rightOffset: 2 },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
      localization: { locale: 'vi-VN' },
    });
    const candle = chart.addSeries(LightweightCharts.CandlestickSeries, {
      upColor: '#16a36a', downColor: '#dc5656', borderUpColor: '#16a36a', borderDownColor: '#dc5656',
      wickUpColor: '#16a36a', wickDownColor: '#dc5656',
    });
    const ema20 = chart.addSeries(LightweightCharts.LineSeries, { color: '#e39a24', lineWidth: 1.5, title: 'EMA 20', lastValueVisible: true, priceLineVisible: false });
    const ema50 = chart.addSeries(LightweightCharts.LineSeries, { color: '#3578d4', lineWidth: 1.5, title: 'EMA 50', lastValueVisible: true, priceLineVisible: false });
    const ema100 = chart.addSeries(LightweightCharts.LineSeries, { color: '#159b8a', lineWidth: 1.5, title: 'EMA 100', lastValueVisible: true, priceLineVisible: false });
    const ema200 = chart.addSeries(LightweightCharts.LineSeries, { color: '#a855c7', lineWidth: 1.5, title: 'EMA 200', lastValueVisible: true, priceLineVisible: false });
    const state = { ...config, el, chart, candle, ema20, ema50, ema100, ema200, bars: [], visibleFrom: 0, resizeObserver: null, hasInitialRange: false };
    chart.subscribeCrosshairMove(param => syncCrosshair(state, param));
    if ('ResizeObserver' in window) {
      state.resizeObserver = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) chart.applyOptions({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) });
      });
      state.resizeObserver.observe(el);
    } else {
      window.addEventListener('resize', () => chart.applyOptions({ width: el.clientWidth, height: el.clientHeight }));
    }
    states.set(config.id, state);
    return state;
  }

  function nearestBar(bars, targetTime) {
    if (!bars.length) return null;
    let low = 0, high = bars.length - 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (bars[mid].time < targetTime) low = mid + 1;
      else high = mid;
    }
    const after = bars[low];
    const before = bars[Math.max(0, low - 1)];
    return Math.abs(after.time - targetTime) < Math.abs(before.time - targetTime) ? after : before;
  }

  function syncCrosshair(source, param) {
    if (isSyncingCrosshair) return;
    isSyncingCrosshair = true;
    try {
      if (!param || !param.time || !param.seriesData || !param.seriesData.get(source.candle)) {
        states.forEach(target => { if (target !== source) target.chart.clearCrosshairPosition(); });
        return;
      }
      const sourceBar = param.seriesData.get(source.candle);
      const sourceTime = typeof param.time === 'number' ? param.time : source.bars.find(bar => bar.time === sourceBar.time)?.time;
      if (!sourceTime) return;
      states.forEach(target => {
        if (target === source) return;
        const bar = nearestBar(target.bars, sourceTime);
        if (bar) target.chart.setCrosshairPosition(bar.close, bar.time, target.candle);
        else target.chart.clearCrosshairPosition();
      });
    } finally {
      isSyncingCrosshair = false;
    }
  }

  function setAllSeries(state) {
    const bars = state.bars;
    state.candle.setData(bars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
    state.ema20.setData(emaPoints(bars, 20));
    state.ema50.setData(emaPoints(bars, 50));
    state.ema100.setData(emaPoints(bars, 100));
    state.ema200.setData(emaPoints(bars, 200));
    const cutoff = Math.floor((Date.now() - state.periodMs) / 1000);
    state.visibleFrom = cutoff;
    // Set the initial range once; preserve user's zoom/scroll on later REST syncs.
    if (!state.hasInitialRange) {
      state.chart.timeScale().setVisibleRange({ from: cutoff, to: Math.floor(Date.now() / 1000) });
      state.hasInitialRange = true;
    }
    const displayed = bars.filter(bar => bar.time >= cutoff);
    $(state.countId).textContent = `${displayed.length} candles`;
  }

  function updateLastCandle(state, bar) {
    if (!Number.isFinite(bar.time) || !Number.isFinite(bar.close)) return;
    const bars = state.bars;
    const last = bars[bars.length - 1];
    if (!last || bar.time > last.time) {
      bars.push(bar);
      if (bars.length > MAX_HISTORY) bars.shift();
    } else {
      const index = bars.findIndex(item => item.time === bar.time);
      if (index < 0) return;
      bars[index] = bar;
      if (index !== bars.length - 1) {
        setAllSeries(state);
        return;
      }
    }
    state.candle.update({ time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close });
    const points20 = emaPoints(bars, 20);
    const points50 = emaPoints(bars, 50);
    const points100 = emaPoints(bars, 100);
    const points200 = emaPoints(bars, 200);
    if (points20.length) state.ema20.update(points20[points20.length - 1]);
    if (points50.length) state.ema50.update(points50[points50.length - 1]);
    if (points100.length) state.ema100.update(points100[points100.length - 1]);
    if (points200.length) state.ema200.update(points200[points200.length - 1]);
    const cutoff = Math.floor((Date.now() - state.periodMs) / 1000);
    $(state.countId).textContent = `${bars.filter(item => item.time >= cutoff).length} candles`;
  }

  async function fetchHistory(state) {
    const query = new URLSearchParams({ instId: INSTRUMENT, bar: state.bar, limit: String(MAX_HISTORY) });
    const hosts = ['https://www.okx.com', 'https://openapi.okx.com'];
    let lastError;
    for (const host of hosts) {
      try {
        const response = await fetch(`${host}/api/v5/market/candles?${query}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        if (payload.code !== '0' || !Array.isArray(payload.data)) throw new Error(payload.msg || 'Invalid OKX response');
        return payload.data.map(parseRow).filter(bar => Number.isFinite(bar.time) && Number.isFinite(bar.close)).sort((a, b) => a.time - b.time);
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('Unable to reach OKX');
  }

  function updateMarketSummary() {
    const state = states.get('1H');
    if (!state || !state.bars.length) return;
    const latest = state.bars[state.bars.length - 1];
    const dayBar = nearestBar(state.bars, latest.time - 24 * 60 * 60);
    const change = dayBar && dayBar.open ? ((latest.close - dayBar.open) / dayBar.open) * 100 : null;
    $('lastPrice').textContent = `$${formatPrice(latest.close)}`;
    $('dayChange').textContent = change === null ? '--' : `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
    $('dayChange').classList.toggle('positive', change !== null && change >= 0);
    $('dayChange').classList.toggle('negative', change !== null && change < 0);
    $('lastUpdated').textContent = formatTime(new Date(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  async function refreshAll(options = {}) {
    if (isRestLoading || destroyed) return;
    isRestLoading = true;
    $('refreshChart').disabled = true;
    if (options.manual || !socket || socket.readyState !== WebSocket.OPEN) setStatus('Syncing REST data...', 'loading');
    chartError.hidden = true;
    try {
      const results = await Promise.all(TIMEFRAMES.map(async config => ({ config, bars: await fetchHistory(states.get(config.id)) })));
      results.forEach(({ config, bars }) => {
        const state = states.get(config.id);
        state.bars = bars.slice(-MAX_HISTORY);
        setAllSeries(state);
      });
      lastRestSync = Date.now();
      $('connectionMode').textContent = socket && socket.readyState === WebSocket.OPEN ? 'WebSocket' : 'REST fallback';
      updateMarketSummary();
      if (socket && socket.readyState === WebSocket.OPEN) setStatus('Live · OKX WebSocket', 'connected');
      else setStatus('REST fallback · 5 min', 'connected');
    } catch (error) {
      setStatus('Connection error', 'error');
      chartError.hidden = false;
      chartError.textContent = `Không thể đồng bộ dữ liệu BTC từ OKX: ${error.message}`;
    } finally {
      isRestLoading = false;
      $('refreshChart').disabled = false;
    }
  }

  function onSocketMessage(event) {
    if (event.data === 'pong') return;
    let message;
    try { message = JSON.parse(event.data); } catch (_) { return; }
    if (message.event === 'error') {
      setStatus('WebSocket error', 'error');
      return;
    }
    if (!message.arg || !Array.isArray(message.data)) return;
    const state = TIMEFRAMES.map(config => states.get(config.id)).find(item => item.channel === message.arg.channel);
    if (!state) return;
    message.data.forEach(row => {
      const bar = parseRow(row);
      if (bar.confirm === '0' || bar.confirm === '1') updateLastCandle(state, bar);
    });
    updateMarketSummary();
    $('connectionMode').textContent = 'WebSocket';
    setStatus('Live · OKX WebSocket', 'connected');
  }

  function connectWebSocket() {
    if (destroyed) return;
    try { socket = new WebSocket(WS_URL); }
    catch (_) { scheduleReconnect(); return; }
    setStatus('Connecting WebSocket...', 'loading');
    socket.addEventListener('open', () => {
      reconnectDelay = 1000;
      socket.send(JSON.stringify({
        op: 'subscribe',
        args: TIMEFRAMES.map(config => ({ channel: config.channel, instId: INSTRUMENT })),
      }));
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      heartbeatTimer = window.setInterval(() => {
        if (socket && socket.readyState === WebSocket.OPEN) socket.send('ping');
      }, 25000);
      $('connectionMode').textContent = 'WebSocket';
      refreshAll();
    });
    socket.addEventListener('message', onSocketMessage);
    socket.addEventListener('error', () => setStatus('WebSocket unavailable', 'error'));
    socket.addEventListener('close', () => {
      if (heartbeatTimer) { window.clearInterval(heartbeatTimer); heartbeatTimer = null; }
      if (destroyed) return;
      $('connectionMode').textContent = 'REST fallback';
      setStatus('REST fallback · reconnecting', 'loading');
      refreshAll();
      scheduleReconnect();
    });
  }

  function scheduleReconnect() {
    if (destroyed || reconnectTimer) return;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connectWebSocket();
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  }

  TIMEFRAMES.forEach(makeChart);
  $('refreshChart').addEventListener('click', () => refreshAll({ manual: true }));
  refreshAll();
  connectWebSocket();
  // REST is a fallback, not a second live feed: poll only while WebSocket is unavailable.
  restTimer = window.setInterval(() => {
    if (!socket || socket.readyState !== WebSocket.OPEN) refreshAll();
  }, REST_REFRESH_MS);

  // Each chart can be collapsed independently. ResizeObserver recalculates dimensions on expand.
  document.querySelectorAll('[data-chart-collapse]').forEach(button => {
    button.addEventListener('click', () => {
      const panel = button.closest('.chart-panel');
      const collapsed = panel.classList.toggle('is-collapsed');
      button.setAttribute('aria-expanded', String(!collapsed));
      button.textContent = collapsed ? 'Mở rộng' : 'Thu gọn';
      if (!collapsed) {
        requestAnimationFrame(() => {
          const state = states.get(panel.dataset.timeframe);
          if (state) state.chart.applyOptions({ width: state.el.clientWidth, height: state.el.clientHeight });
        });
      }
    });
  });

  window.addEventListener('beforeunload', () => {
    destroyed = true;
    if (restTimer) window.clearInterval(restTimer);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    if (heartbeatTimer) window.clearInterval(heartbeatTimer);
    if (socket && socket.readyState <= WebSocket.OPEN) socket.close();
    states.forEach(state => {
      if (state.resizeObserver) state.resizeObserver.disconnect();
      state.chart.remove();
    });
  });
})();
