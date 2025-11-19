// src/services/priceService.js
import { STOCKS, getRandomPrice } from "../data/stock";

let prices = {};
let histories = {};
const HISTORY_LIMIT = 32;
let intervalId = null;
const subscribers = new Set();

export function initPrices() {
  STOCKS.forEach((s) => {
    prices[s.symbol] = s.basePrice;
    histories[s.symbol] = [+(s.basePrice).toFixed(2)];
  });
}

export function getPrice(symbol) {
  return prices[symbol] ?? null;
}

export function getAllPrices() {
  return { ...prices };
}

export function getPriceHistory(symbol) {
  return histories[symbol] ? [...histories[symbol]] : [];
}

function broadcast() {
  subscribers.forEach((cb) => {
    try {
      cb(getAllPrices());
    } catch (e) {
      // ignore subscriber errors
    }
  });
}

export function subscribe(cb) {
  subscribers.add(cb);
  // send initial
  cb(getAllPrices());
  return () => subscribers.delete(cb);
}

export function startPriceUpdates(ms = 2000) {
  if (intervalId) return; // already running
  initPrices();
  intervalId = setInterval(() => {
    // update each price with small random walk around base
    STOCKS.forEach((s) => {
      const variability = (Math.random() * 0.02 - 0.01) * s.basePrice; // +/-1%
      const prev = prices[s.symbol] ?? s.basePrice;
      const next = +(prev + variability).toFixed(2);
      prices[s.symbol] = Math.max(0.01, next);
      // update history
      histories[s.symbol] = histories[s.symbol] || [];
      histories[s.symbol].push(prices[s.symbol]);
      if (histories[s.symbol].length > HISTORY_LIMIT) histories[s.symbol].shift();
    });
    broadcast();
  }, ms);
}

export function stopPriceUpdates() {
  if (intervalId) clearInterval(intervalId);
  intervalId = null;
}
