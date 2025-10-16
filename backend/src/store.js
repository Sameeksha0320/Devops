// Simple in-memory store. Persists as long as the process is alive.
export const store = {
  expenses: [],
  nextId: 1,
  isReady: false,
};

export function initStore() {
  // Could load initial data from file in future; for now, mark as ready
  store.isReady = true;
}

export function listExpenses({ category, from, to } = {}) {
  let items = [...store.expenses];
  if (category) {
    items = items.filter((e) => e.category === category);
  }
  if (from) {
    const f = new Date(from).getTime();
    if (!Number.isNaN(f)) items = items.filter((e) => new Date(e.date).getTime() >= f);
  }
  if (to) {
    const t = new Date(to).getTime();
    if (!Number.isNaN(t)) items = items.filter((e) => new Date(e.date).getTime() <= t);
  }
  return items;
}

export function addExpense({ title, amount, category, date }) {
  const id = store.nextId++;
  const createdAt = new Date().toISOString();
  const expense = { id, title, amount: Number(amount), category, date, createdAt };
  store.expenses.push(expense);
  return expense;
}
