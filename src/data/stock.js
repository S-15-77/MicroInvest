// src/data/stocks.js

export const STOCKS = [
  { symbol: "SHOP", name: "Shopify Inc.", basePrice: 90 },
  { symbol: "RY",   name: "Royal Bank of Canada", basePrice: 120 },
  { symbol: "TD",   name: "Toronto-Dominion Bank", basePrice: 85 },
  { symbol: "BNS",  name: "Bank of Nova Scotia", basePrice: 70 },
  { symbol: "ENB",  name: "Enbridge Inc.", basePrice: 50 },
  { symbol: "BMO",  name: "Bank of Montreal", basePrice: 110 },
  { symbol: "CNQ",  name: "Canadian Natural Resources", basePrice: 40 },
  { symbol: "CP",   name: "Canadian Pacific Railway", basePrice: 100 },
];

export function getRandomPrice(basePrice) {
  const variation = (Math.random() * 0.1 - 0.05) * basePrice; 
  return +(basePrice + variation).toFixed(2);
}