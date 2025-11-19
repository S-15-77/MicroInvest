// src/services/bankService.js
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";

// Login with card + password
export async function loginWithCard(cardNumber, password) {
  const userRef = doc(db, "bankUsers", cardNumber);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    throw new Error("Account not found");
  }

  const data = snap.data();
  if (data.password !== password) {
    throw new Error("Invalid password");
  }

  return { id: snap.id, ...data };
}

export async function getUser(cardNumber) {
  const userRef = doc(db, "bankUsers", cardNumber);
  const snap = await getDoc(userRef);
  if (!snap.exists()) throw new Error("User not found");
  return { id: snap.id, ...snap.data() };
}

export async function createUser({ cardNumber, name, password, balance = 1000 }) {
  const userRef = doc(db, "bankUsers", cardNumber);
  const snap = await getDoc(userRef);
  if (snap.exists()) throw new Error("Account already exists with this card number");
  await setDoc(userRef, {
    name,
    cardNumber,
    password,
    balance,
    createdAt: serverTimestamp(),
  });
  return { id: cardNumber, name, cardNumber, balance };
}

export async function updateBalance(cardNumber, newBalance) {
  const userRef = doc(db, "bankUsers", cardNumber);
  await updateDoc(userRef, {
    balance: newBalance,
  });
}

export async function addTransaction({
  userCardNumber,
  to,
  amountSent,
  roundupAmount,
}) {
  const txRef = collection(db, "transactions");
  await addDoc(txRef, {
    userCardNumber,
    to,
    amountSent,
    roundupAmount,
    currency: "CAD",
    createdAt: serverTimestamp(),
  });
}

export async function getTransactions(userCardNumber) {
  const txRef = collection(db, "transactions");
  const q = query(txRef, where("userCardNumber", "==", userCardNumber));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addInvestment({
  userCardNumber,
  stockSymbol,
  stockName,
  investedAmount,
  unitsBought,
  priceAtBuy,
}) {
  const invRef = collection(db, "investments");
  await addDoc(invRef, {
    userCardNumber,
    stockSymbol,
    stockName,
    investedAmount,
    unitsBought,
    priceAtBuy,
    createdAt: serverTimestamp(),
  });
}

export async function getInvestments(userCardNumber) {
  const invRef = collection(db, "investments");
  const q = query(invRef, where("userCardNumber", "==", userCardNumber));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteInvestment(investmentId) {
  const invRef = doc(db, "investments", investmentId);
  await deleteDoc(invRef);
}