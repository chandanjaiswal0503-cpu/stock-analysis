# PulseTrade - Real Time Stock Analysis Mini Project

PulseTrade is a high-interaction frontend mini project built with HTML, CSS, and JavaScript. It uses a generated stock-analysis dataset for eight popular assets and simulates real-time market movement in the browser.

## Features

- Interactive stock watchlist with search
- Real-time simulated price updates
- Candlestick chart drawn with Canvas
- Hover tooltip with OHLC and volume data
- Time ranges: 1M, 3M, 6M, 1Y
- Moving average, volume, and forecast toggles
- AI-style forecast card, market pulse meter, risk score, metrics, and analysis feed
- DSA-based stock analysis using binary heaps and quick sort
- Responsive layout for desktop, tablet, and mobile

## DSA Concepts Used

- Binary max heap finds the top gainer from all stocks.
- Binary min heap finds the weakest mover from all stocks.
- Quick sort ranks stocks by composite score and average volume.
- Composite score combines range return, forecast strength, and risk.

## How to Run

Open `index.html` in a browser.

No installation or internet connection is required for the app logic. The Google Font link is optional; if it cannot load, the app falls back to system fonts.

## Files

- `index.html` - page structure
- `styles.css` - high-graphics responsive UI styling
- `app.js` - dataset generation, live simulation, charts, metrics, and interactivity
