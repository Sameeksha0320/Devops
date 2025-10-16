import React, { useEffect, useMemo, useState } from 'react'

function useApiBase() {
  const fromEnv = import.meta.env.VITE_API_BASE
  return useMemo(() => {
    if (fromEnv) return fromEnv
    // Default to relative /api (works in K8s behind frontend Nginx proxy)
    return '/api'
  }, [fromEnv])
}

export default function App() {
  const API_BASE = useApiBase()
  const [health, setHealth] = useState('unknown')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)

  // Add form
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [date, setDate] = useState('')

  // Filters
  const [filterCategory, setFilterCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  async function pingHealth() {
    try {
      const res = await fetch(`/healthz`)
      setHealth(res.ok ? 'ok' : 'degraded')
    } catch (e) {
      setHealth('down')
    }
  }

  async function loadExpenses() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterCategory) params.set('category', filterCategory)
      if (from) params.set('from', from)
      if (to) params.set('to', to)
      const res = await fetch(`${API_BASE}/api/expenses?${params.toString()}`)
      const data = await res.json()
      setItems(data.items || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function addExpense(e) {
    e.preventDefault()
    try {
      const res = await fetch(`${API_BASE}/api/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, amount: Number(amount), category, date }),
      })
      if (!res.ok) throw new Error('Failed to create expense')
      setTitle('')
      setAmount('')
      setCategory('')
      setDate('')
      await loadExpenses()
    } catch (err) {
      console.error(err)
      alert('Failed to add expense')
    }
  }

  useEffect(() => {
    pingHealth()
    loadExpenses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', margin: '2rem auto', maxWidth: 800 }}>
      <h1>Expense Tracker POC</h1>
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <span><strong>Backend:</strong> {health}</span>
        <button onClick={pingHealth}>Recheck Health</button>
      </div>

      <section style={{ marginTop: '2rem', padding: '1rem', border: '1px solid #ddd', borderRadius: 6 }}>
        <h2>Add Expense</h2>
        <form onSubmit={addExpense} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            Amount
            <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            Category
            <input value={category} onChange={(e) => setCategory(e.target.value)} required />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit">Add</button>
          </div>
        </form>
      </section>

      <section style={{ marginTop: '2rem', padding: '1rem', border: '1px solid #ddd', borderRadius: 6 }}>
        <h2>Filters</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 120px', gap: '0.75rem' }}>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            Category
            <input value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column' }}>
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <div style={{ alignSelf: 'end' }}>
            <button onClick={loadExpenses}>Apply</button>
          </div>
        </div>
      </section>

      <section style={{ marginTop: '2rem', padding: '1rem', border: '1px solid #ddd', borderRadius: 6 }}>
        <h2>Expenses {loading ? '(loading...)' : ''}</h2>
        {items.length === 0 ? (
          <p>No expenses.</p>
        ) : (
          <table width="100%" cellPadding="6" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th align="left">ID</th>
                <th align="left">Title</th>
                <th align="right">Amount</th>
                <th align="left">Category</th>
                <th align="left">Date</th>
                <th align="left">Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td>{e.title}</td>
                  <td align="right">{Number(e.amount).toFixed(2)}</td>
                  <td>{e.category}</td>
                  <td>{e.date}</td>
                  <td>{new Date(e.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <footer style={{ marginTop: '2rem', color: '#666' }}>
        <small>API Base: {API_BASE}</small>
      </footer>
    </div>
  )
}
