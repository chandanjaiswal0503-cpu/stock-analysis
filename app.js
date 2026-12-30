const stocks = [
  { symbol: "AAPL", name: "Apple Inc.", base: 189.84, sector: "Technology", cap: "2.91T", beta: 1.21, seed: 7 },
  { symbol: "MSFT", name: "Microsoft Corp.", base: 421.37, sector: "Cloud", cap: "3.13T", beta: 0.89, seed: 13 },
  { symbol: "TSLA", name: "Tesla Inc.", base: 238.69, sector: "Automotive", cap: "761.4B", beta: 2.04, seed: 21 },
  { symbol: "NVDA", name: "NVIDIA Corp.", base: 128.45, sector: "Semiconductor", cap: "3.16T", beta: 1.69, seed: 29 },
  { symbol: "AMZN", name: "Amazon.com Inc.", base: 184.22, sector: "Commerce", cap: "1.94T", beta: 1.15, seed: 37 },
  { symbol: "GOOGL", name: "Alphabet Inc.", base: 173.51, sector: "Internet", cap: "2.12T", beta: 1.03, seed: 43 },
  { symbol: "INFY", name: "Infosys Ltd.", base: 22.17, sector: "IT Services", cap: "92.8B", beta: 0.74, seed: 51 },
  { symbol: "JPM", name: "JPMorgan Chase", base: 205.13, sector: "Banking", cap: "589.1B", beta: 1.11, seed: 61 }
];

const state = {
  selected: stocks[0],
  range: 30,
  indicators: { ma: true, volume: true, forecast: false },
  pointerIndex: null,
  tick: 0
};

const els = {
  watchlist: document.getElementById("watchlist"),
  search: document.getElementById("stockSearch"),
  stockName: document.getElementById("stockName"),
  stockTicker: document.getElementById("stockTicker"),
  stockPrice: document.getElementById("stockPrice"),
  stockChange: document.getElementById("stockChange"),
  stockSignal: document.getElementById("stockSignal"),
  spark: document.getElementById("sparkCanvas"),
  main: document.getElementById("mainChart"),
  tooltip: document.getElementById("chartTooltip"),
  forecastValue: document.getElementById("forecastValue"),
  forecastText: document.getElementById("forecastText"),
  forecastBars: document.getElementById("forecastBars"),
  riskRing: document.getElementById("riskRing"),
  riskScore: document.getElementById("riskScore"),
  riskText: document.getElementById("riskText"),
  metricGrid: document.getElementById("metricGrid"),
  analysisFeed: document.getElementById("analysisFeed"),
  dsaBoard: document.getElementById("dsaBoard"),
  pulseFill: document.getElementById("pulseFill"),
  pulseState: document.getElementById("pulseState")
};

function seededRandom(seed) {
  let value = seed % 2147483647;
  return () => {
    value = value * 16807 % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeSeries(stock, days = 365) {
  const rand = seededRandom(stock.seed);
  const data = [];
  let close = stock.base * (0.84 + rand() * 0.18);
  const start = new Date();
  start.setDate(start.getDate() - days);

  for (let i = 0; i < days; i++) {
    const wave = Math.sin((i + stock.seed) / 13) * 0.014 + Math.cos(i / 31) * 0.01;
    const shock = (rand() - 0.49) * stock.beta * 0.028;
    const open = close * (1 + (rand() - 0.5) * 0.012);
    close = Math.max(2, close * (1 + wave + shock));
    const high = Math.max(open, close) * (1 + rand() * 0.018);
    const low = Math.min(open, close) * (1 - rand() * 0.018);
    const volume = Math.round((38 + rand() * 150 + Math.abs(shock) * 2400) * 1_000_000);
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    data.push({ date, open, high, low, close, volume });
  }

  const scale = stock.base / data[data.length - 1].close;
  return data.map(item => ({
    ...item,
    open: item.open * scale,
    high: item.high * scale,
    low: item.low * scale,
    close: item.close * scale
  }));
}

const dataset = Object.fromEntries(stocks.map(stock => [stock.symbol, makeSeries(stock)]));

function currency(value) {
  return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function shortNumber(value) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  return `${(value / 1_000_000).toFixed(1)}M`;
}

function visibleData() {
  return dataset[state.selected.symbol].slice(-state.range);
}

function movingAverage(data, period = 10) {
  return data.map((_, index) => {
    const slice = data.slice(Math.max(0, index - period + 1), index + 1);
    return slice.reduce((sum, item) => sum + item.close, 0) / slice.length;
  });
}

class BinaryHeap {
  constructor(compare) {
    this.compare = compare;
    this.items = [];
  }

  push(value) {
    this.items.push(value);
    this.bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const end = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = end;
      this.sinkDown(0);
    }
    return top;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.compare(this.items[parent], this.items[index])) break;
      [this.items[parent], this.items[index]] = [this.items[index], this.items[parent]];
      index = parent;
    }
  }

  sinkDown(index) {
    while (true) {
      const left = index * 2 + 1;
      const right = index * 2 + 2;
      let best = index;

      if (left < this.items.length && !this.compare(this.items[best], this.items[left])) {
        best = left;
      }
      if (right < this.items.length && !this.compare(this.items[best], this.items[right])) {
        best = right;
      }
      if (best === index) break;
      [this.items[index], this.items[best]] = [this.items[best], this.items[index]];
      index = best;
    }
  }
}

function quickSortStocks(items, scoreSelector, direction = "desc") {
  if (items.length <= 1) return [...items];
  const [pivot, ...rest] = items;
  const before = [];
  const after = [];

  rest.forEach(item => {
    const shouldComeBefore = direction === "desc"
      ? scoreSelector(item) >= scoreSelector(pivot)
      : scoreSelector(item) < scoreSelector(pivot);
    (shouldComeBefore ? before : after).push(item);
  });

  return [
    ...quickSortStocks(before, scoreSelector, direction),
    pivot,
    ...quickSortStocks(after, scoreSelector, direction)
  ];
}

function buildStockAnalysis() {
  const summaries = stocks.map(stock => {
    const data = dataset[stock.symbol].slice(-state.range);
    const stats = calculateStats(data);
    const score = stats.rangeChange * 1.8 + stats.forecast * 1.25 - stats.risk * 0.08;
    return { stock, stats, score };
  });

  const gainHeap = new BinaryHeap((a, b) => a.stats.rangeChange >= b.stats.rangeChange);
  const lossHeap = new BinaryHeap((a, b) => a.stats.rangeChange <= b.stats.rangeChange);
  summaries.forEach(item => {
    gainHeap.push(item);
    lossHeap.push(item);
  });

  return {
    bestMover: gainHeap.pop(),
    worstMover: lossHeap.pop(),
    byScore: quickSortStocks(summaries, item => item.score, "desc"),
    byVolume: quickSortStocks(summaries, item => item.stats.avgVolume, "desc")
  };
}

function calculateStats(data, stock = state.selected) {
  const first = data[0];
  const last = data[data.length - 1];
  const prev = data[data.length - 2] || first;
  const change = ((last.close - prev.close) / prev.close) * 100;
  const rangeChange = ((last.close - first.close) / first.close) * 100;
  const high = Math.max(...data.map(item => item.high));
  const low = Math.min(...data.map(item => item.low));
  const avgVolume = data.reduce((sum, item) => sum + item.volume, 0) / data.length;
  const volatility = data.slice(1).reduce((sum, item, index) => {
    const previous = data[index].close;
    return sum + Math.abs((item.close - previous) / previous);
  }, 0) / Math.max(1, data.length - 1) * 100;
  const forecast = rangeChange * 0.28 + (change * 0.72);
  const risk = Math.min(96, Math.max(12, Math.round(volatility * 17 + stock.beta * 18)));

  return { first, last, prev, change, rangeChange, high, low, avgVolume, volatility, forecast, risk };
}

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

function drawSpark(data) {
  const { ctx, width, height } = setupCanvas(els.spark);
  const values = data.slice(-42).map(item => item.close);
  const min = Math.min(...values);
  const max = Math.max(...values);
  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "rgba(53, 240, 162, 0.35)");
  gradient.addColorStop(1, "rgba(53, 240, 162, 0)");

  ctx.beginPath();
  values.forEach((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - ((value - min) / Math.max(1, max - min)) * (height - 18) - 9;
    index ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.beginPath();
  values.forEach((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - ((value - min) / Math.max(1, max - min)) * (height - 18) - 9;
    index ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#35f0a2";
  ctx.stroke();
}

function drawMainChart() {
  const data = visibleData();
  const { ctx, width, height } = setupCanvas(els.main);
  const pad = { top: 20, right: 22, bottom: state.indicators.volume ? 96 : 42, left: 58 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const lows = data.map(item => item.low);
  const highs = data.map(item => item.high);
  const min = Math.min(...lows) * 0.992;
  const max = Math.max(...highs) * 1.008;
  const candleGap = chartW / data.length;
  const candleW = Math.max(4, candleGap * 0.58);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,0.018)";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.font = "12px Inter, sans-serif";
  ctx.fillStyle = "rgba(238,248,241,0.6)";
  for (let i = 0; i <= 5; i++) {
    const y = pad.top + (chartH / 5) * i;
    const price = max - ((max - min) / 5) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.fillText(currency(price), 8, y + 4);
  }

  const yFor = value => pad.top + (1 - (value - min) / (max - min)) * chartH;
  const xFor = index => pad.left + index * candleGap + candleGap / 2;

  if (state.indicators.volume) {
    const maxVol = Math.max(...data.map(item => item.volume));
    data.forEach((item, index) => {
      const x = xFor(index) - candleW / 2;
      const barH = (item.volume / maxVol) * 58;
      ctx.fillStyle = item.close >= item.open ? "rgba(53,240,162,0.24)" : "rgba(255,94,125,0.24)";
      ctx.fillRect(x, height - 34 - barH, candleW, barH);
    });
  }

  data.forEach((item, index) => {
    const x = xFor(index);
    const up = item.close >= item.open;
    const color = up ? "#35f0a2" : "#ff5e7d";
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, yFor(item.high));
    ctx.lineTo(x, yFor(item.low));
    ctx.stroke();
    const y = Math.min(yFor(item.open), yFor(item.close));
    const h = Math.max(2, Math.abs(yFor(item.open) - yFor(item.close)));
    ctx.fillRect(x - candleW / 2, y, candleW, h);
  });

  if (state.indicators.ma) {
    const ma = movingAverage(data);
    ctx.beginPath();
    ma.forEach((value, index) => {
      const x = xFor(index);
      const y = yFor(value);
      index ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#54d5ff";
    ctx.stroke();
  }

  if (state.indicators.forecast) {
    const last = data[data.length - 1];
    const stats = calculateStats(data, stock);
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(xFor(data.length - 1), yFor(last.close));
    for (let i = 1; i <= 9; i++) {
      const projected = last.close * (1 + (stats.forecast / 100) * (i / 9));
      ctx.lineTo(xFor(data.length - 1) + i * candleGap, yFor(projected));
    }
    ctx.strokeStyle = "#f7c948";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (state.pointerIndex !== null) {
    const index = Math.min(data.length - 1, Math.max(0, state.pointerIndex));
    const item = data[index];
    const x = xFor(index);
    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, height - 32);
    ctx.stroke();
    els.tooltip.style.display = "block";
    els.tooltip.style.left = `${x}px`;
    els.tooltip.style.top = `${yFor(item.high)}px`;
    els.tooltip.innerHTML = `
      <strong>${item.date.toLocaleDateString()}</strong><br>
      Open: ${currency(item.open)}<br>
      High: ${currency(item.high)}<br>
      Low: ${currency(item.low)}<br>
      Close: ${currency(item.close)}<br>
      Volume: ${shortNumber(item.volume)}
    `;
  } else {
    els.tooltip.style.display = "none";
  }
}

function renderWatchlist() {
  const filter = els.search.value.trim().toLowerCase();
  const items = stocks.filter(stock =>
    stock.symbol.toLowerCase().includes(filter) || stock.name.toLowerCase().includes(filter)
  );

  els.watchlist.innerHTML = items.map(stock => {
    const data = dataset[stock.symbol];
    const stats = calculateStats(data.slice(-30), stock);
    const trend = stats.change >= 0 ? "up" : "down";
    return `
      <button class="watch-item ${stock.symbol === state.selected.symbol ? "active" : ""}" data-symbol="${stock.symbol}">
        <span>
          <span class="watch-symbol">${stock.symbol}</span>
          <span class="watch-meta">${stock.sector}</span>
        </span>
        <span class="watch-price">
          ${currency(stats.last.close)}
          <span class="${trend}">${stats.change >= 0 ? "+" : ""}${stats.change.toFixed(2)}%</span>
        </span>
      </button>
    `;
  }).join("");
}

function renderDetails() {
  const data = visibleData();
  const stats = calculateStats(data);
  const dsa = buildStockAnalysis();
  const trend = stats.change >= 0 ? "up" : "down";
  const signal = stats.forecast > 2 ? "Strong Buy" : stats.forecast > 0.4 ? "Buy" : stats.forecast > -1.2 ? "Hold" : "Sell";

  els.stockName.textContent = state.selected.name;
  els.stockTicker.textContent = state.selected.symbol;
  els.stockPrice.textContent = currency(stats.last.close);
  els.stockChange.className = `change ${trend}`;
  els.stockChange.textContent = `${stats.change >= 0 ? "+" : ""}${stats.change.toFixed(2)}% today | ${stats.rangeChange >= 0 ? "+" : ""}${stats.rangeChange.toFixed(2)}% range`;
  els.stockSignal.textContent = signal;
  els.stockSignal.style.background = signal.includes("Sell") ? "var(--red)" : signal === "Hold" ? "var(--amber)" : "var(--green)";

  els.forecastValue.textContent = `${stats.forecast >= 0 ? "+" : ""}${stats.forecast.toFixed(1)}%`;
  els.forecastText.textContent = stats.forecast >= 0
    ? "Momentum favors upside with active buyer participation."
    : "Short-term pressure is rising; wait for confirmation.";
  els.forecastBars.innerHTML = Array.from({ length: 8 }, (_, i) => {
    const height = 22 + Math.abs(Math.sin(i + stats.forecast)) * 34;
    return `<span style="height:${height}px"></span>`;
  }).join("");

  els.riskRing.style.setProperty("--score", stats.risk);
  els.riskScore.textContent = stats.risk;
  els.riskText.textContent = stats.risk > 70 ? "High volatility setup" : stats.risk > 42 ? "Moderate risk profile" : "Balanced risk profile";

  const pulse = Math.min(94, Math.max(6, 50 + stats.forecast * 8));
  els.pulseFill.style.width = `${pulse}%`;
  els.pulseState.textContent = pulse > 62 ? "Greed" : pulse < 42 ? "Fear" : "Neutral";

  els.metricGrid.innerHTML = [
    ["Market Cap", state.selected.cap],
    ["Day High", currency(stats.last.high)],
    ["Day Low", currency(stats.last.low)],
    ["Avg Volume", shortNumber(stats.avgVolume)],
    ["Volatility", `${stats.volatility.toFixed(2)}%`],
    ["Beta", state.selected.beta.toFixed(2)]
  ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join("");

  els.analysisFeed.innerHTML = [
    {
      title: `${signal} signal detected`,
      body: `Forecast model projects ${stats.forecast >= 0 ? "positive" : "negative"} drift across the selected window.`
    },
    {
      title: "Liquidity scan",
      body: `${shortNumber(stats.avgVolume)} average shares traded with ${stats.volatility.toFixed(2)}% realized volatility.`
    },
    {
      title: "Range breakout map",
      body: `Resistance near ${currency(stats.high)} and support near ${currency(stats.low)}.`
    },
    {
      title: "DSA ranking pass",
      body: `Quick sort ranks ${dsa.byScore[0].stock.symbol} highest, while heap top finds ${dsa.bestMover.stock.symbol} as the strongest mover.`
    }
  ].map(item => `
    <div class="feed-item">
      <span class="feed-dot"></span>
      <div><strong>${item.title}</strong><p>${item.body}</p></div>
    </div>
  `).join("");

  renderDsaBoard(dsa);

  drawSpark(data);
  drawMainChart();
  renderWatchlist();
}

function renderDsaBoard(dsa) {
  const scoreRows = dsa.byScore.slice(0, 5).map((item, index) => `
    <div class="rank-row ${item.stock.symbol === state.selected.symbol ? "selected" : ""}">
      <span class="rank-index">#${index + 1}</span>
      <strong>${item.stock.symbol}</strong>
      <span>${item.score.toFixed(2)} score</span>
      <em class="${item.stats.rangeChange >= 0 ? "up" : "down"}">${item.stats.rangeChange >= 0 ? "+" : ""}${item.stats.rangeChange.toFixed(2)}%</em>
    </div>
  `).join("");

  const volumeRows = dsa.byVolume.slice(0, 3).map(item => `
    <div class="mini-row">
      <strong>${item.stock.symbol}</strong>
      <span>${shortNumber(item.stats.avgVolume)} avg volume</span>
    </div>
  `).join("");

  els.dsaBoard.innerHTML = `
    <article class="algo-card">
      <span class="algo-kicker">Quick Sort</span>
      <h3>Best Composite Scores</h3>
      <div class="rank-list">${scoreRows}</div>
    </article>
    <article class="algo-card">
      <span class="algo-kicker">Max Heap</span>
      <h3>Top Gainer</h3>
      <div class="heap-pick up">
        <strong>${dsa.bestMover.stock.symbol}</strong>
        <span>${dsa.bestMover.stats.rangeChange >= 0 ? "+" : ""}${dsa.bestMover.stats.rangeChange.toFixed(2)}%</span>
      </div>
      <p>Heap root gives the highest range return in O(1) after O(n log n) insertion.</p>
    </article>
    <article class="algo-card">
      <span class="algo-kicker">Min Heap</span>
      <h3>Weakest Mover</h3>
      <div class="heap-pick down">
        <strong>${dsa.worstMover.stock.symbol}</strong>
        <span>${dsa.worstMover.stats.rangeChange >= 0 ? "+" : ""}${dsa.worstMover.stats.rangeChange.toFixed(2)}%</span>
      </div>
      <p>Min heap tracks downside pressure without scanning the whole list again.</p>
    </article>
    <article class="algo-card">
      <span class="algo-kicker">Sorting</span>
      <h3>Volume Leaders</h3>
      <div class="mini-list">${volumeRows}</div>
    </article>
  `;
}

function setStock(symbol) {
  const stock = stocks.find(item => item.symbol === symbol);
  if (!stock) return;
  state.selected = stock;
  state.pointerIndex = null;
  renderDetails();
}

els.watchlist.addEventListener("click", event => {
  const button = event.target.closest(".watch-item");
  if (button) setStock(button.dataset.symbol);
});

els.search.addEventListener("input", renderWatchlist);

document.querySelectorAll(".range-btn").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".range-btn").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    state.range = Number(button.dataset.range);
    state.pointerIndex = null;
    renderDetails();
  });
});

document.querySelectorAll(".tool-btn").forEach(button => {
  button.addEventListener("click", () => {
    const key = button.dataset.indicator;
    state.indicators[key] = !state.indicators[key];
    button.classList.toggle("active", state.indicators[key]);
    drawMainChart();
  });
});

els.main.addEventListener("mousemove", event => {
  const rect = els.main.getBoundingClientRect();
  const data = visibleData();
  const x = event.clientX - rect.left;
  const padLeft = 58;
  const padRight = 22;
  const chartW = rect.width - padLeft - padRight;
  const index = Math.round(((x - padLeft) / chartW) * (data.length - 1));
  state.pointerIndex = Math.min(data.length - 1, Math.max(0, index));
  drawMainChart();
});

els.main.addEventListener("mouseleave", () => {
  state.pointerIndex = null;
  drawMainChart();
});

window.addEventListener("resize", renderDetails);

setInterval(() => {
  state.tick += 1;
  const latest = dataset[state.selected.symbol].at(-1);
  const drift = Math.sin(state.tick / 5 + state.selected.seed) * 0.0008 + (Math.random() - 0.5) * 0.0014;
  latest.close = Math.max(2, latest.close * (1 + drift));
  latest.high = Math.max(latest.high, latest.close * 1.002);
  latest.low = Math.min(latest.low, latest.close * 0.998);
  latest.volume = Math.round(latest.volume * (0.985 + Math.random() * 0.03));
  renderDetails();
}, 2600);

renderWatchlist();
renderDetails();
