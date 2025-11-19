// src/components/Portfolio.js
import React, { useEffect, useMemo, useState } from "react";
import {
  getInvestments,
  deleteInvestment,
  updateBalance,
  addTransaction,
  addInvestment,
} from "../services/bankService";
import { subscribe, getAllPrices, getPriceHistory } from "../services/priceService";
import { STOCKS } from "../data/stock";
import "./Portfolio.css";

// simple sparkline path generator from an array of numeric prices
function sparklinePath(data = [], width = 80, height = 28) {
  if (!data || data.length === 0) return "";
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const step = width / Math.max(1, data.length - 1);
  return data
    .map((v, i) => {
      const x = (i * step).toFixed(2);
      // invert y so larger values are higher on the svg (smaller y)
      const y = ((1 - (v - min) / range) * (height - 2) + 1).toFixed(2);
      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

function Portfolio({ user, setUser, setView }) {
  const [investments, setInvestments] = useState([]);
  const [prices, setPrices] = useState(getAllPrices());
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("All");

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const inv = await getInvestments(user.cardNumber);
        if (mounted) setInvestments(inv);
      } catch (e) {
        console.error(e);
      }
    }
    load();

    const unsub = subscribe((p) => {
      if (mounted) setPrices(p);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [user.cardNumber]);

  const handleSell = async (inv) => {
    try {
      setProcessing(true);
      setError("");
      const current = prices[inv.stockSymbol] ?? inv.priceAtBuy;
      const saleAmount = +(inv.unitsBought * current).toFixed(2);
      const newBalance = +(user.balance + saleAmount).toFixed(2);

      await updateBalance(user.cardNumber, newBalance);
      // record the sale as a transaction
      await addTransaction({
        userCardNumber: user.cardNumber,
        to: `Stock Sale ${inv.stockSymbol}`,
        amountSent: saleAmount,
        roundupAmount: 0,
      });
      await deleteInvestment(inv.id);
      setInvestments((prev) => prev.filter((x) => x.id !== inv.id));
      setUser((prev) => ({ ...prev, balance: newBalance }));
      // add to local transactions list if Dashboard/other component subscribes or shows local state
      // We don't have transactions state here; rely on Dashboard to fetch fresh transactions or user can reload.
    } catch (err) {
      console.error(err);
      setError("Could not sell this stock. Try again.");
    } finally {
      setProcessing(false);
    }
  };

  const tabs = ["All", "Finance Service", "Energy", "Materials", "Technology", "Consumer Staples"];

  // combine STOCKS with user's holdings
  const rows = useMemo(() => {
    const map = {};
    (investments || []).forEach((i) => (map[i.stockSymbol] = i));
    return STOCKS.filter((s) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
    }).map((s) => ({
      stock: s,
      holding: map[s.symbol] || null,
    }));
  }, [investments, search]);

  return (
    <div className="portfolio-page">
      <div className="portfolio-top">
        <button onClick={() => setView("dashboard")} className="back-btn">← Back</button>
        <h2>Stocks</h2>
      </div>

      <div className="portfolio-controls">
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t} className={`tab ${t === activeTab ? 'active' : ''}`} onClick={() => setActiveTab(t)}>{t}</button>
          ))}
        </div>
        <div className="search">
          <input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="stock-table">
        <div className="table-header">
          <div className="col col-qty">Qty.</div>
          <div className="col col-name">Stock Name</div>
          <div className="col col-price">Price</div>
          <div className="col col-value">Value</div>
          <div className="col col-balance">Balance</div>
          <div className="col col-wait">Waitlist</div>
        </div>

        <div className="table-body">
          {rows.map(({ stock, holding }) => {
            const symbol = stock.symbol;
            const name = stock.name;
            const current = prices[symbol] ?? stock.basePrice;
            const qty = holding ? holding.unitsBought : 0;
            const value = +(qty * current).toFixed(2);
            const invested = holding ? holding.investedAmount : 0;
            const profit = +(value - invested).toFixed(2);
            const history = getPriceHistory(symbol);
            const boughtPrice = holding ? holding.priceAtBuy : null;
            const perUnitChange = holding ? +(current - boughtPrice).toFixed(2) : 0;
            const totalChange = holding ? +(perUnitChange * (holding.unitsBought || 0)).toFixed(2) : 0;
            return (
              <div className="table-row" key={symbol}>
                <div className="col col-qty"><input type="checkbox" /></div>
                <div className="col col-name">
                  <div className="stock-meta">
                    <div className="stock-symbol">{symbol}</div>
                    <div className="stock-name">{name}</div>
                  </div>
                </div>
                <div className="col col-price">
                  <div className="price-row">
                    <svg width="80" height="28" viewBox="0 0 80 28" preserveAspectRatio="none">
                      <path d={sparklinePath(history, 80, 28)} fill="none" stroke={profit >= 0 ? '#34d399' : '#fb7185'} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
                    </svg>
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>
                      <div className={`price ${perUnitChange >= 0 ? 'up' : 'down'}`}>${current.toFixed(2)}</div>
                      {holding ? (
                        <div className="bought-price">
                          <div>bought ${boughtPrice.toFixed(2)} ({Math.round(boughtPrice * 100)}¢)</div>
                          <div>current ${current.toFixed(2)} ({Math.round(current * 100)}¢) <span className={`delta ${perUnitChange >= 0 ? 'up' : 'down'}`}>{perUnitChange >= 0 ? '+' : ''}{perUnitChange.toFixed(2)}</span> <span className="pct-change">({((perUnitChange / boughtPrice) * 100).toFixed(2)}%)</span></div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="col col-value">${value.toLocaleString()}</div>
                <div className="col col-balance">${(+user.balance).toLocaleString()}</div>
                <div className="col col-wait">
                  {holding ? (
                    <div className="hold-actions">
                      <div className={`pl ${profit >= 0 ? 'up' : 'down'}`}>${profit.toFixed(2)}</div>
                      <button disabled={processing} onClick={() => handleSell(holding)} className="sell-btn small">Sell</button>
                    </div>
                  ) : (
                    <div className="wait-actions">
                      <button className="buy-btn" disabled={processing} onClick={async () => {
                        // small helper to prompt and sanitize numeric input
                        const promptAmount = () => {
                          const raw = window.prompt(`Enter amount to spend on ${symbol} (available: $${user.balance.toFixed(2)})`, "");
                          if (raw === null) return null;
                          // remove currency symbols, commas and whitespace
                          const cleaned = String(raw).replace(/[^0-9.\-]/g, "").trim();
                          const val = parseFloat(cleaned);
                          return Number.isFinite(val) ? val : NaN;
                        };

                        try {
                          setError("");
                          const inputVal = promptAmount();
                          if (inputVal === null) return; // user cancelled
                          const amt = inputVal;
                          if (!Number.isFinite(amt) || amt <= 0) {
                            setError("Please enter a valid numeric amount to buy.");
                            return;
                          }
                          if (amt > user.balance) {
                            setError("Insufficient funds for this purchase.");
                            return;
                          }
                          if (!Number.isFinite(current) || current <= 0) {
                            setError("Current price is unavailable. Try again later.");
                            return;
                          }

                          setProcessing(true);

                          const units = +(amt / current).toFixed(6);
                          if (!Number.isFinite(units) || units <= 0) {
                            setError("Entered amount is too small to buy fractional units at current price.");
                            return;
                          }

                          // create investment
                          await addInvestment({
                            userCardNumber: user.cardNumber,
                            stockSymbol: symbol,
                            stockName: name,
                            investedAmount: amt,
                            unitsBought: units,
                            priceAtBuy: current,
                          });

                          // deduct balance
                          const newBalance = +(user.balance - amt).toFixed(2);
                          await updateBalance(user.cardNumber, newBalance);

                          // add transaction record
                          await addTransaction({
                            userCardNumber: user.cardNumber,
                            to: `Stock Purchase ${symbol}`,
                            amountSent: amt,
                            roundupAmount: 0,
                          });

                          // refresh investments
                          const inv = await getInvestments(user.cardNumber);
                          setInvestments(inv);
                          setUser((prev) => ({ ...prev, balance: newBalance }));
                        } catch (err) {
                          console.error(err);
                          setError("Could not complete purchase. Check console for details.");
                        } finally {
                          setProcessing(false);
                        }
                      }}>Buy</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default Portfolio;
