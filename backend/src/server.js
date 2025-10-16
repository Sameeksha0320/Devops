import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { initStore, listExpenses, addExpense, store } from './store.js';

const app = express();
const PORT = process.env.PORT || 8080;
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';

// Middleware
app.use(helmet());
app.use(cors({ origin: ALLOW_ORIGIN }));
app.use(express.json());
app.use(morgan('dev'));

// Health endpoints
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

app.get('/readyz', (_req, res) => {
  if (store.isReady) return res.status(200).json({ ready: true });
  return res.status(503).json({ ready: false });
});

// API
app.get('/api/expenses', (req, res) => {
  const { category, from, to } = req.query;
  const data = listExpenses({ category, from, to });
  res.json({ items: data });
});

app.post('/api/expenses', (req, res) => {
  const { title, amount, category, date } = req.body || {};
  if (!title || amount == null || !category || !date) {
    return res.status(400).json({ error: 'Missing required fields: title, amount, category, date' });
  }
  const created = addExpense({ title, amount, category, date });
  res.status(201).json(created);
});

// Startup
app.listen(PORT, () => {
  initStore();
  // eslint-disable-next-line no-console
  console.log(`backend listening on :${PORT}`);
});
