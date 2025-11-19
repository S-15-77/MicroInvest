// src/components/Dashboard.js
import React, { useEffect, useState } from "react";
import {
  getUser,
  getTransactions,
  getInvestments,
  updateBalance,
  addTransaction,
  addInvestment,
  deleteInvestment,
} from "../services/bankService";
import { STOCKS, getRandomPrice } from "../data/stock";
import "./Dashboard.css";

function Dashboard({ user, setUser, setView }) {
  const [freshUser, setFreshUser] = useState(user);
  const [transactions, setTransactions] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featuredStocks, setFeaturedStocks] = useState([]);

  // --- Send money form state ---
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // --- Round-up & investment flow ---
  const [roundupInfo, setRoundupInfo] = useState(null); // { amountSent, to, roundUpAmount }
  const [showInvestPrompt, setShowInvestPrompt] = useState(false);
  const [showStockPicker, setShowStockPicker] = useState(false);
  const [stockOptions, setStockOptions] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const u = await getUser(user.cardNumber);
        setFreshUser(u);

        const tx = await getTransactions(user.cardNumber);
        setTransactions(tx);

        const inv = await getInvestments(user.cardNumber);
        setInvestments(inv);

        // Random 3 "best" stocks for right column
        const shuffled = [...STOCKS].sort(() => 0.5 - Math.random());
        const top3 = shuffled.slice(0, 3).map((s) => ({
          ...s,
          price: getRandomPrice(s.basePrice),
        }));
        setFeaturedStocks(top3);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user.cardNumber]);

  const handleLogout = () => {
    setUser(null);
  };

  // ---- SEND MONEY FORM SUBMIT ----
  const handleSendMoney = (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const amountNum = parseFloat(amount);

    if (!to.trim()) {
      setError("Please enter who you are sending to.");
      return;
    }
    if (isNaN(amountNum) || amountNum <= 0) {
      setError("Please enter a valid amount.");
      return;
    }

    const rounded = Math.ceil(amountNum);
    const roundUp = +(rounded - amountNum).toFixed(2);
    const maxDebit = amountNum + roundUp;

    if (maxDebit > freshUser.balance) {
      setError("Insufficient balance for this transfer (including round-up).");
      return;
    }

    if (roundUp > 0) {
      setRoundupInfo({
        amountSent: amountNum,
        to: to.trim(),
        roundUpAmount: roundUp,
      });
      setShowInvestPrompt(true);
    } else {
      processTransaction({
        amountSent: amountNum,
        roundUpAmount: 0,
        to: to.trim(),
        selectedStock: null,
      });
    }
  };

  // ---- USER CHOOSES "NO" FOR INVESTMENT ----
  const handleNoInvest = () => {
    if (!roundupInfo) return;
    processTransaction({
      amountSent: roundupInfo.amountSent,
      roundUpAmount: 0,
      to: roundupInfo.to,
      selectedStock: null,
    });
    setShowInvestPrompt(false);
    setRoundupInfo(null);
  };

  // ---- USER CHOOSES "YES" FOR INVESTMENT -> SHOW 3 RANDOM STOCKS ----
  const handleYesInvest = () => {
    if (!roundupInfo) return;

    const shuffled = [...STOCKS].sort(() => 0.5 - Math.random());
    const three = shuffled.slice(0, 3).map((s) => ({
      ...s,
      price: getRandomPrice(s.basePrice),
    }));
    setStockOptions(three);
    setShowInvestPrompt(false);
    setShowStockPicker(true);
  };

  // ---- USER PICKS A STOCK TO INVEST ROUND-UP ----
  const handlePickStock = (stock) => {
    if (!roundupInfo) return;

    processTransaction({
      amountSent: roundupInfo.amountSent,
      roundUpAmount: roundupInfo.roundUpAmount,
      to: roundupInfo.to,
      selectedStock: stock,
    });

    setShowStockPicker(false);
    setRoundupInfo(null);
  };

  // ---- CORE BUY FLOW (TRANSFER + OPTIONAL INVESTMENT) ----
  const processTransaction = async ({
    amountSent,
    roundUpAmount,
    to,
    selectedStock,
  }) => {
    try {
      setProcessing(true);
      setError("");
      setMessage("");

      const totalDebit = +(amountSent + roundUpAmount).toFixed(2);
      if (totalDebit > freshUser.balance) {
        setError("Insufficient balance.");
        return;
      }

      const newBalance = +(freshUser.balance - totalDebit).toFixed(2);

      // 1) Update balance in Firestore
      await updateBalance(user.cardNumber, newBalance);

      // 2) Add transaction
      await addTransaction({
        userCardNumber: user.cardNumber,
        to,
        amountSent,
        roundupAmount: roundUpAmount,
      });

      // 3) Add investment (if user invested round-up)
      let newInvestment = null;
      if (roundUpAmount > 0 && selectedStock) {
        const unitsBought = +(roundUpAmount / selectedStock.price).toFixed(4);
        await addInvestment({
          userCardNumber: user.cardNumber,
          stockSymbol: selectedStock.symbol,
          stockName: selectedStock.name,
          investedAmount: roundUpAmount,
          unitsBought,
          priceAtBuy: selectedStock.price,
        });
        newInvestment = {
          id: Math.random().toString(36).slice(2),
          userCardNumber: user.cardNumber,
          stockSymbol: selectedStock.symbol,
          stockName: selectedStock.name,
          investedAmount: roundUpAmount,
          unitsBought,
          priceAtBuy: selectedStock.price,
        };
      }

      // 4) Update local state
      setFreshUser((prev) => ({ ...prev, balance: newBalance }));

      setTransactions((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).slice(2),
          userCardNumber: user.cardNumber,
          to,
          amountSent,
          roundupAmount: roundUpAmount,
          currency: "CAD",
          createdAt: {
            toDate: () => new Date(),
          },
        },
      ]);

      if (newInvestment) {
        setInvestments((prev) => [...prev, newInvestment]);
      }

      setTo("");
      setAmount("");
      setMessage(
        `Sent CAD ${amountSent.toFixed(2)} to ${to}${
          roundUpAmount > 0
            ? ` and invested CAD ${roundUpAmount.toFixed(2)}.`
            : "."
        }`
      );
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  // ---- SELL STOCK (CREDIT BACK TO BALANCE) ----
  const handleSell = async (inv) => {
    try {
      setProcessing(true);
      setError("");
      setMessage("");

      // Find base price from STOCKS; fallback to priceAtBuy
      const meta = STOCKS.find((s) => s.symbol === inv.stockSymbol);
      const basePrice = meta?.basePrice || inv.priceAtBuy;
      const currentPrice = getRandomPrice(basePrice);

      const saleAmount = +(inv.unitsBought * currentPrice).toFixed(2);
      const newBalance = +(freshUser.balance + saleAmount).toFixed(2);

      // 1) Update balance in Firestore
      await updateBalance(user.cardNumber, newBalance);

      // 1.b) Record a transaction for this sale so it appears in the transactions list
      await addTransaction({
        userCardNumber: user.cardNumber,
        to: `Stock Sale ${inv.stockSymbol}`,
        amountSent: saleAmount,
        roundupAmount: 0,
      });

      // 2) Delete this investment document
      await deleteInvestment(inv.id);

      // 3) Update local state
      setFreshUser((prev) => ({ ...prev, balance: newBalance }));
      setInvestments((prev) => prev.filter((x) => x.id !== inv.id));

      // 4) Add a local transaction entry so the Dashboard transactions list shows immediately
      setTransactions((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).slice(2),
          userCardNumber: user.cardNumber,
          to: `Stock Sale ${inv.stockSymbol}`,
          amountSent: saleAmount,
          roundupAmount: 0,
          currency: "CAD",
          createdAt: { toDate: () => new Date() },
        },
      ]);

      setMessage(
        `Sold ${inv.stockSymbol} for CAD ${saleAmount.toFixed(
          2
        )} at CAD ${currentPrice.toFixed(2)} per unit.`
      );
    } catch (err) {
      console.error(err);
      setError("Could not sell this stock. Try again.");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return <div className="dashboard">Loading...</div>;
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h2>Welcome, {freshUser.name}</h2>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button onClick={() => setView && setView('portfolio')} style={{ marginRight: '0.5rem' }}>Portfolio</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <section className="balance-section">
        <h3>Current Balance</h3>
        <p className="balance-amount">CAD ${freshUser.balance.toFixed(2)}</p>
      </section>

      {/* GRID: left = send/invest flow, right = top stocks */}
      <div className="dashboard-grid">
        {/* LEFT COLUMN: Send money + invest prompts */}
        <div>
          <section className="send-money-section">
            <h3>Send Money</h3>
            <form onSubmit={handleSendMoney} className="send-money-form">
              <div className="form-row">
                <label>
                  Send To
                  <input
                    type="text"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    placeholder="e.g., Coffee Shop"
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Amount (CAD)
                  <input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 12.40"
                  />
                </label>
              </div>
              {error && <p className="error">{error}</p>}
              {message && <p className="success">{message}</p>}
              <button type="submit" disabled={processing}>
                {processing ? "Processing..." : "Send Money"}
              </button>
            </form>

            {/* STEP 2: ASK IF THEY WANT TO INVEST ROUND-UP */}
            {showInvestPrompt && roundupInfo && (
              <div className="invest-prompt">
                <h4>Invest Your Spare Change?</h4>
                <p>
                  You are sending{" "}
                  <strong>
                    CAD {roundupInfo.amountSent.toFixed(2)}
                  </strong>{" "}
                  to <strong>{roundupInfo.to}</strong>.
                </p>
                <p>
                  If we round up to the next dollar, you can invest the spare
                  change of{" "}
                  <strong>
                    CAD {roundupInfo.roundUpAmount.toFixed(2)}
                  </strong>{" "}
                  into stocks.
                </p>
                <div className="invest-buttons">
                  <button onClick={handleNoInvest}>No, just send</button>
                  <button onClick={handleYesInvest}>
                    Yes, invest the round-up
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: SHOW 3 RANDOM STOCKS TO PICK FROM */}
            {showStockPicker && roundupInfo && (
              <div className="stock-picker">
                <h4>
                  Choose a stock to invest your CAD{" "}
                  {roundupInfo.roundUpAmount.toFixed(2)}
                </h4>
                <div className="stock-list">
                  {stockOptions.map((s) => (
                    <div
                      key={s.symbol}
                      className="stock-card choose-card"
                    >
                      <h4>{s.symbol}</h4>
                      <p>{s.name}</p>
                      <p>Price: CAD ${s.price}</p>
                      <button onClick={() => handlePickStock(s)}>
                        Invest round-up into this
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: "Top 3" demo stocks */}
        <section className="featured-stocks">
          <h3>Top 3 Stocks (Demo)</h3>
          <div className="stock-list">
            {featuredStocks.map((s) => (
              <div key={s.symbol} className="stock-card">
                <h4>{s.symbol}</h4>
                <p>{s.name}</p>
                <p>Price: CAD ${s.price}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* TRANSACTION HISTORY */}
      <section className="transactions-section">
        <h3>Transaction History</h3>
        {transactions.length === 0 ? (
          <p>No transactions yet.</p>
        ) : (
          <table className="transactions-table">
            <thead>
              <tr>
                <th>To</th>
                <th>Amount Sent (CAD)</th>
                <th>Round-up Invested (CAD)</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td>{tx.to}</td>
                  <td>{tx.amountSent.toFixed(2)}</td>
                  <td>{tx.roundupAmount.toFixed(2)}</td>
                  <td>
                    {tx.createdAt?.toDate
                      ? tx.createdAt.toDate().toLocaleString()
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* PORTFOLIO WITH SELL BUTTON */}
      <section className="portfolio-section">
        <h3>Investment Portfolio</h3>
        {investments.length === 0 ? (
          <p>No investments yet.</p>
        ) : (
          <ul className="portfolio-list">
            {investments.map((inv) => (
              <li key={inv.id} className="portfolio-item">
                <div className="portfolio-info">
                  <div className="portfolio-line-main">
                    <span className="portfolio-symbol">
                      {inv.stockSymbol}
                    </span>
                    <span>
                      Invested CAD {inv.investedAmount.toFixed(2)} @ CAD{" "}
                      {inv.priceAtBuy.toFixed(2)}
                    </span>
                  </div>
                  <div className="portfolio-line-sub">
                    <span>{inv.unitsBought.toFixed(4)} units</span>
                  </div>
                </div>
                <button
                  className="sell-button"
                  disabled={processing}
                  onClick={() => handleSell(inv)}
                >
                  Sell &amp; add to balance
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default Dashboard;