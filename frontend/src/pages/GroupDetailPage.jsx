import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Search, Users, Trash2, Pencil, X, Wallet, Receipt, ArrowRight, CheckCircle2, UserPlus, Mail, Filter } from 'lucide-react'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatMoney, initials, categoryColor } from '../utils'

const CATEGORIES = ['All', 'Food', 'Travel', 'Stay', 'Utilities', 'Other', 'Settlement']

function Modal({ open, title, onClose, children, wide = false }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-md'} bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl animate-fade-slide max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-white p-1"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

const emptyExpense = () => ({
  title: '',
  amount: '',
  paidByEmail: '',
  splitType: 'equal',
  participantEmails: [],
  customSplits: {},
  category: 'Food',
  date: new Date().toISOString().slice(0, 10),
})

export default function GroupDetailPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [group, setGroup] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [balances, setBalances] = useState([])
  const [settlements, setSettlements] = useState([])
  const [totalSpend, setTotalSpend] = useState(0)
  const [loading, setLoading] = useState(true)
  const [slow, setSlow] = useState(false)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [memberFilter, setMemberFilter] = useState(null)

  const [showMembers, setShowMembers] = useState(false)
  const [invite, setInvite] = useState({ name: '', email: '' })
  const [busy, setBusy] = useState(false)

  const [expenseModal, setExpenseModal] = useState(false)
  const [editingExpense, setEditingExpense] = useState(null)
  const [expenseForm, setExpenseForm] = useState(emptyExpense())

  const [confirmSettle, setConfirmSettle] = useState(null)
  const [confirmDeleteExpense, setConfirmDeleteExpense] = useState(null)

  const myEmail = (user?.email || '').toLowerCase()
  const isOwner = group?.ownerId === user?._id || group?.members?.some((m) => m.email === myEmail && m.role === 'owner')

  const loadAll = async () => {
    const timer = setTimeout(() => setSlow(true), 3000)
    try {
      const [gRes, eRes, bRes] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get(`/groups/${id}/expenses`),
        api.get(`/groups/${id}/balances`),
      ])
      setGroup(gRes.data.group)
      setExpenses(eRes.data.expenses || [])
      setBalances(bRes.data.balances || [])
      setSettlements(bRes.data.settlements || [])
      setTotalSpend(bRes.data.totalSpend || 0)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load group.')
      if (err?.response?.status === 403 || err?.response?.status === 404) nav('/')
    } finally {
      clearTimeout(timer)
      setSlow(false)
      setLoading(false)
    }
  }

  useEffect(() => { loadAll() }, [id])

  const refreshBalances = async () => {
    try {
      const [eRes, bRes] = await Promise.all([
        api.get(`/groups/${id}/expenses`),
        api.get(`/groups/${id}/balances`),
      ])
      setExpenses(eRes.data.expenses || [])
      setBalances(bRes.data.balances || [])
      setSettlements(bRes.data.settlements || [])
      setTotalSpend(bRes.data.totalSpend || 0)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to refresh.')
    }
  }

  const visibleExpenses = useMemo(() => {
    let list = expenses
    if (category !== 'All') list = list.filter((e) => e.category === category)
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((e) => e.title.toLowerCase().includes(q) || e.paidByEmail.includes(q) || e.category.toLowerCase().includes(q))
    if (memberFilter) {
      list = list.filter((e) => e.paidByEmail === memberFilter || (e.splits || []).some((s) => s.email === memberFilter))
    }
    return list
  }, [expenses, category, search, memberFilter])

  const memberName = (email) => group?.members?.find((m) => m.email === email)?.name || email

  const openAddExpense = () => {
    const emails = (group?.members || []).map((m) => m.email)
    const custom = {}
    emails.forEach((e) => { custom[e] = '' })
    setEditingExpense(null)
    setExpenseForm({
      ...emptyExpense(),
      paidByEmail: myEmail || emails[0] || '',
      participantEmails: emails,
      customSplits: custom,
    })
    setExpenseModal(true)
  }

  const openEditExpense = (exp) => {
    const emails = (group?.members || []).map((m) => m.email)
    const custom = {}
    emails.forEach((e) => { custom[e] = '' })
    ;(exp.splits || []).forEach((s) => { custom[s.email] = String(s.amount) })
    setEditingExpense(exp)
    setExpenseForm({
      title: exp.title,
      amount: String(exp.amount),
      paidByEmail: exp.paidByEmail,
      splitType: exp.splitType,
      participantEmails: exp.splitType === 'equal' ? (exp.splits || []).map((s) => s.email) : emails,
      customSplits: custom,
      category: exp.category,
      date: exp.date ? new Date(exp.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    })
    setExpenseModal(true)
  }

  const toggleParticipant = (email) => {
    setExpenseForm((f) => {
      const has = f.participantEmails.includes(email)
      return { ...f, participantEmails: has ? f.participantEmails.filter((e) => e !== email) : [...f.participantEmails, email] }
    })
  }

  const customSum = useMemo(() => {
    return Object.values(expenseForm.customSplits).reduce((s, v) => s + (Number(v) || 0), 0)
  }, [expenseForm.customSplits])

  const amountNum = Number(expenseForm.amount) || 0
  const remaining = Math.round((amountNum - customSum) * 100) / 100
  const customValid = expenseForm.splitType !== 'custom' || (amountNum > 0 && Math.abs(remaining) <= 0.01 && Object.values(expenseForm.customSplits).some((v) => Number(v) > 0))
  const equalValid = expenseForm.splitType !== 'equal' || expenseForm.participantEmails.length > 0
  const canSubmitExpense = expenseForm.title.trim().length >= 2 && amountNum >= 0.01 && expenseForm.paidByEmail && customValid && equalValid

  const submitExpense = async (e) => {
    e.preventDefault()
    if (!canSubmitExpense) return
    setBusy(true)
    try {
      const payload = {
        title: expenseForm.title.trim(),
        amount: amountNum,
        paidByEmail: expenseForm.paidByEmail,
        splitType: expenseForm.splitType,
        category: expenseForm.category,
        date: expenseForm.date,
      }
      if (expenseForm.splitType === 'equal') {
        payload.participantEmails = expenseForm.participantEmails
      } else {
        payload.splits = Object.entries(expenseForm.customSplits)
          .filter(([, v]) => Number(v) > 0)
          .map(([email, v]) => ({ email, amount: Number(v) }))
      }
      if (editingExpense) {
        await api.put(`/expenses/${editingExpense._id}`, payload)
        toast.success('Expense updated.')
      } else {
        await api.post(`/groups/${id}/expenses`, payload)
        toast.success('Expense added.')
      }
      setExpenseModal(false)
      setEditingExpense(null)
      await refreshBalances()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save expense.')
    } finally {
      setBusy(false)
    }
  }

  const deleteExpense = async () => {
    if (!confirmDeleteExpense) return
    setBusy(true)
    try {
      await api.delete(`/expenses/${confirmDeleteExpense._id}`)
      toast.success('Expense deleted.')
      setConfirmDeleteExpense(null)
      await refreshBalances()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete expense.')
    } finally {
      setBusy(false)
    }
  }

  const addMember = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invite.email)) { toast.error('Enter a valid email.'); return }
    if (invite.name.trim().length < 1) { toast.error('Name is required.'); return }
    setBusy(true)
    try {
      const { data } = await api.post(`/groups/${id}/members`, { email: invite.email.trim().toLowerCase(), name: invite.name.trim() })
      setGroup(data.group)
      setInvite({ name: '', email: '' })
      toast.success('Member invited/added.')
      await refreshBalances()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add member.')
    } finally {
      setBusy(false)
    }
  }

  const removeMember = async (email) => {
    setBusy(true)
    try {
      const { data } = await api.delete(`/groups/${id}/members/${encodeURIComponent(email)}`)
      setGroup(data.group)
      toast.success('Member removed.')
      await refreshBalances()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove member.')
    } finally {
      setBusy(false)
    }
  }

  const settleUp = async () => {
    if (!confirmSettle) return
    setBusy(true)
    try {
      await api.post(`/groups/${id}/expenses`, {
        title: `Settlement: ${confirmSettle.fromName} → ${confirmSettle.toName}`,
        amount: confirmSettle.amount,
        paidByEmail: confirmSettle.fromEmail,
        splitType: 'custom',
        splits: [{ email: confirmSettle.toEmail, amount: confirmSettle.amount }],
        category: 'Settlement',
        date: new Date().toISOString().slice(0, 10),
      })
      toast.success('Settlement recorded.')
      setConfirmSettle(null)
      await refreshBalances()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not record settlement.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 px-4 py-8">
        <div className="max-w-6xl mx-auto space-y-4">
          {slow && <div className="bg-amber-500/10 border border-amber-500/20 text-amber-200 rounded-lg px-4 py-3 text-sm">Waking up free server... this can take up to a minute on first load.</div>}
          <div className="h-8 w-48 bg-zinc-900 rounded animate-pulse" />
          <div className="h-32 bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse" />
          <div className="grid md:grid-cols-2 gap-4">
            <div className="h-64 bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse" />
            <div className="h-64 bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    )
  }

  if (!group) return null

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="text-zinc-400 hover:text-white p-2 -ml-2 rounded-lg hover:bg-zinc-800 transition"><ArrowLeft size={18} /></Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-lg truncate">{group.name}</h1>
                <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full border ${isOwner ? 'bg-amber-500/10 text-amber-300 border-amber-500/20' : 'bg-zinc-800 text-zinc-300 border-zinc-700'}`}>
                  {isOwner ? 'owner' : 'member'}
                </span>
              </div>
              {group.description && <p className="text-xs text-zinc-500 truncate">{group.description}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowMembers(true)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition">
              <Users size={16} /> <span className="hidden sm:inline">Members</span> <span className="text-zinc-400">({group.members?.length || 0})</span>
            </button>
            <button onClick={openAddExpense} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition">
              <Plus size={16} /> <span className="hidden sm:inline">Add Expense</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="text-xs text-zinc-500 mb-1">Total spend</div>
            <div className="text-2xl font-bold text-emerald-400">{formatMoney(totalSpend)}</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="text-xs text-zinc-500 mb-1">Expenses</div>
            <div className="text-2xl font-bold">{expenses.filter((e) => !e.isSettlement).length}</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="text-xs text-zinc-500 mb-1">Members</div>
            <div className="text-2xl font-bold">{group.members?.length || 0}</div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="text-xs text-zinc-500 mb-1">Your net</div>
            {(() => {
              const me = balances.find((b) => b.email === myEmail)
              const v = me?.netBalance || 0
              const cls = v > 0.009 ? 'text-emerald-400' : v < -0.009 ? 'text-rose-400' : 'text-zinc-200'
              return <div className={`text-2xl font-bold ${cls}`}>{v > 0 ? '+' : ''}{formatMoney(v)}</div>
            })()}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold flex items-center gap-2"><Wallet size={18} className="text-indigo-400" /> Member balances</h2>
              {memberFilter && <button onClick={() => setMemberFilter(null)} className="text-xs text-indigo-400 hover:text-indigo-300">Clear filter</button>}
            </div>
            <div className="space-y-2">
              {balances.map((b) => {
                const positive = b.netBalance > 0.009
                const negative = b.netBalance < -0.009
                const tone = positive ? 'text-emerald-400' : negative ? 'text-rose-400' : 'text-zinc-400'
                const bg = positive ? 'bg-emerald-500/10 border-emerald-500/20' : negative ? 'bg-rose-500/10 border-rose-500/20' : 'bg-zinc-950 border-zinc-800'
                const active = memberFilter === b.email
                return (
                  <button key={b.email} onClick={() => setMemberFilter(active ? null : b.email)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-3 rounded-lg border transition text-left ${bg} ${active ? 'ring-2 ring-indigo-500/40' : 'hover:border-zinc-700'}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-medium shrink-0">{initials(b.name)}</div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{b.name} {b.email === myEmail && <span className="text-zinc-500">(you)</span>}</div>
                        <div className="text-xs text-zinc-500 truncate">{b.email}</div>
                      </div>
                    </div>
                    <div className={`text-sm font-semibold ${tone}`}>
                      {positive ? '+' : ''}{formatMoney(b.netBalance)}
                      <div className="text-[10px] font-normal text-zinc-500 text-right">{positive ? 'gets back' : negative ? 'owes' : 'settled'}</div>
                    </div>
                  </button>
                )
              })}
              {balances.length === 0 && <div className="text-sm text-zinc-500 py-4 text-center">No balances yet.</div>}
            </div>
          </section>

          <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="font-semibold flex items-center gap-2 mb-4"><CheckCircle2 size={18} className="text-emerald-400" /> Who owes whom</h2>
            {settlements.length === 0 ? (
              <div className="text-sm text-zinc-400 bg-zinc-950 border border-zinc-800 rounded-lg p-6 text-center">
                <div className="text-emerald-400 font-medium mb-1">All settled up!</div>
                <div className="text-zinc-500">No pending transfers in this group.</div>
              </div>
            ) : (
              <div className="space-y-3">
                {settlements.map((s, idx) => (
                  <div key={`${s.fromEmail}-${s.toEmail}-${idx}`} className="flex items-center justify-between gap-3 bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                    <div className="flex items-center gap-2 min-w-0 text-sm">
                      <span className="text-rose-300 truncate">{s.fromName}</span>
                      <ArrowRight size={14} className="text-zinc-500 shrink-0" />
                      <span className="text-emerald-300 truncate">{s.toName}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-semibold text-sm">{formatMoney(s.amount)}</span>
                      <button onClick={() => setConfirmSettle(s)} className="text-xs px-3 py-1.5 rounded-md bg-emerald-600/15 text-emerald-300 border border-emerald-500/20 hover:bg-emerald-600/25 transition">
                        Settle up
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <h2 className="font-semibold flex items-center gap-2"><Receipt size={18} className="text-indigo-400" /> Expense ledger</h2>
            <div className="relative w-full md:w-72">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {CATEGORIES.map((c) => (
              <button key={c} onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${category === c ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'}`}>
                {c}
              </button>
            ))}
            {memberFilter && (
              <span className="px-3 py-1.5 rounded-full text-xs font-medium border bg-violet-500/10 text-violet-300 border-violet-500/20">
                Filtered: {memberName(memberFilter)}
              </span>
            )}
          </div>

          {visibleExpenses.length === 0 ? (
            <div className="text-sm text-zinc-400 bg-zinc-950 border border-zinc-800 rounded-lg p-8 text-center">
              <Filter size={20} className="mx-auto mb-2 text-zinc-600" />
              {expenses.length === 0 ? 'No expenses yet. Add the first one to start tracking.' : 'No expenses match your filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-zinc-500 border-b border-zinc-800">
                    <th className="py-2 pr-3 font-medium">Title</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium">Paid by</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium text-right">Amount</th>
                    <th className="py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleExpenses.map((e) => {
                    const canEdit = isOwner || e.createdBy === user?._id
                    return (
                      <tr key={e._id} className="border-b border-zinc-800/70 hover:bg-zinc-950/40">
                        <td className="py-3 pr-3">
                          <div className="font-medium text-zinc-100">{e.title}</div>
                          <div className="text-xs text-zinc-500">{e.splitType === 'equal' ? `Equal • ${e.splits?.length || 0} people` : `Custom • ${e.splits?.length || 0} people`}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] border ${categoryColor(e.category)}`}>{e.category}</span>
                        </td>
                        <td className="py-3 pr-3 text-zinc-300">{memberName(e.paidByEmail)}</td>
                        <td className="py-3 pr-3 text-zinc-400">{e.date ? new Date(e.date).toLocaleDateString() : '-'}</td>
                        <td className="py-3 pr-3 text-right font-semibold text-zinc-100">{formatMoney(e.amount)}</td>
                        <td className="py-3 text-right">
                          {canEdit && (
                            <div className="inline-flex items-center gap-1">
                              <button onClick={() => openEditExpense(e)} className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition" title="Edit"><Pencil size={14} /></button>
                              <button onClick={() => setConfirmDeleteExpense(e)} className="p-1.5 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition" title="Delete"><Trash2 size={14} /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <Modal open={showMembers} title="Members & invites" onClose={() => setShowMembers(false)}>
        <div className="space-y-3 mb-5">
          {(group.members || []).map((m) => {
            const joined = !!m.userId
            return (
              <div key={m.email} className="flex items-center justify-between gap-3 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-medium shrink-0">{initials(m.name)}</div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{m.name} {m.role === 'owner' && <span className="text-amber-400 text-xs">(owner)</span>}</div>
                    <div className="text-xs text-zinc-500 truncate">{m.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full border ${joined ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>
                    {joined ? 'Joined' : 'Invited'}
                  </span>
                  {isOwner && m.role !== 'owner' && (
                    <button onClick={() => removeMember(m.email)} disabled={busy} className="text-zinc-500 hover:text-rose-400 p-1 rounded transition" title="Remove member">
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {isOwner ? (
          <form onSubmit={addMember} className="border-t border-zinc-800 pt-4 space-y-3">
            <div className="text-sm font-medium flex items-center gap-2"><UserPlus size={15} className="text-indigo-400" /> Add member by Gmail / email</div>
            <input value={invite.name} onChange={(e) => setInvite((f) => ({ ...f, name: e.target.value }))} placeholder="Friend's name"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input value={invite.email} onChange={(e) => setInvite((f) => ({ ...f, email: e.target.value }))} placeholder="friend@gmail.com"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
            </div>
            <button type="submit" disabled={busy} className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg py-2.5 text-sm font-medium transition">
              {busy ? 'Adding...' : 'Add member'}
            </button>
            <p className="text-xs text-zinc-500">No email is sent. When they sign in with the same email, this plan appears automatically.</p>
          </form>
        ) : (
          <p className="text-xs text-zinc-500 border-t border-zinc-800 pt-4">Only the owner can invite or remove members.</p>
        )}
      </Modal>

      <Modal open={expenseModal} title={editingExpense ? 'Edit expense' : 'Add expense'} onClose={() => { setExpenseModal(false); setEditingExpense(null) }} wide>
        <form onSubmit={submitExpense} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Title</span>
              <input value={expenseForm.title} onChange={(e) => setExpenseForm((f) => ({ ...f, title: e.target.value }))} placeholder="Dinner, cab, groceries..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" maxLength={80} />
            </label>
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Amount (₹)</span>
              <input type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))} placeholder="0.00"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Paid by</span>
              <select value={expenseForm.paidByEmail} onChange={(e) => setExpenseForm((f) => ({ ...f, paidByEmail: e.target.value }))}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition">
                {(group.members || []).map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Category</span>
              <select value={expenseForm.category} onChange={(e) => setExpenseForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition">
                {['Food','Travel','Stay','Utilities','Other','Settlement'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Date</span>
              <input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-zinc-300">Split type</span>
              <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-1 flex gap-1">
                {['equal', 'custom'].map((t) => (
                  <button key={t} type="button" onClick={() => setExpenseForm((f) => ({ ...f, splitType: t }))}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${expenseForm.splitType === t ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
                    {t === 'equal' ? 'Equal' : 'Custom'}
                  </button>
                ))}
              </div>
            </div>

            {expenseForm.splitType === 'equal' ? (
              <div>
                <p className="text-xs text-zinc-500 mb-2">Select who shares this expense.</p>
                <div className="flex flex-wrap gap-2">
                  {(group.members || []).map((m) => {
                    const active = expenseForm.participantEmails.includes(m.email)
                    return (
                      <button key={m.email} type="button" onClick={() => toggleParticipant(m.email)}
                        className={`px-3 py-2 rounded-lg text-sm border transition ${active ? 'bg-indigo-600/15 text-indigo-200 border-indigo-500/30' : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700'}`}>
                        {m.name}
                      </button>
                    )
                  })}
                </div>
                {expenseForm.participantEmails.length === 0 && <p className="text-xs text-rose-300 mt-2">Select at least one member.</p>}
                {amountNum > 0 && expenseForm.participantEmails.length > 0 && (
                  <p className="text-xs text-zinc-500 mt-3">Each pays about <span className="text-zinc-300">{formatMoney(amountNum / expenseForm.participantEmails.length)}</span></p>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-zinc-500">Assign exact amounts per member.</span>
                  <span className={Math.abs(remaining) <= 0.01 && amountNum > 0 ? 'text-emerald-400' : 'text-amber-300'}>
                    {Math.abs(remaining) <= 0.01 && amountNum > 0 ? 'Matched' : `Remaining: ${formatMoney(remaining)}`}
                  </span>
                </div>
                <div className="h-2 bg-zinc-950 border border-zinc-800 rounded-full overflow-hidden mb-3">
                  <div
                    className={`h-full transition-all ${Math.abs(remaining) <= 0.01 && amountNum > 0 ? 'bg-emerald-500' : remaining < -0.01 ? 'bg-rose-500' : 'bg-indigo-500'}`}
                    style={{ width: `${amountNum > 0 ? Math.min(100, Math.max(0, (customSum / amountNum) * 100)) : 0}%` }}
                  />
                </div>
                <div className="space-y-2">
                  {(group.members || []).map((m) => (
                    <div key={m.email} className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-zinc-200 truncate">{m.name}</div>
                        <div className="text-xs text-zinc-500 truncate">{m.email}</div>
                      </div>
                      <input type="number" min="0" step="0.01" value={expenseForm.customSplits[m.email] ?? ''} onChange={(e) => setExpenseForm((f) => ({ ...f, customSplits: { ...f.customSplits, [m.email]: e.target.value } }))}
                        placeholder="0.00" className="w-28 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition" />
                    </div>
                  ))}
                </div>
                {amountNum > 0 && Math.abs(remaining) > 0.01 && (
                  <p className="text-xs text-amber-300 mt-2">Split total must match the amount (within ₹0.01).</p>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={() => { setExpenseModal(false); setEditingExpense(null) }} className="px-4 py-2 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 transition">Cancel</button>
            <button type="submit" disabled={busy || !canSubmitExpense} className="px-4 py-2 rounded-lg text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition">
              {busy ? 'Saving...' : (editingExpense ? 'Save changes' : 'Add expense')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!confirmSettle} title="Confirm settlement" onClose={() => setConfirmSettle(null)}>
        {confirmSettle && (
          <>
            <p className="text-sm text-zinc-400 mb-5">
              Record that <span className="text-zinc-100 font-medium">{confirmSettle.fromName}</span> paid <span className="text-zinc-100 font-medium">{confirmSettle.toName}</span> <span className="text-emerald-400 font-semibold">{formatMoney(confirmSettle.amount)}</span>?
              This creates a settlement entry and updates balances.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmSettle(null)} className="px-4 py-2 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 transition">Cancel</button>
              <button onClick={settleUp} disabled={busy} className="px-4 py-2 rounded-lg text-sm bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-60 transition">{busy ? 'Recording...' : 'Confirm settlement'}</button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!confirmDeleteExpense} title="Delete expense?" onClose={() => setConfirmDeleteExpense(null)}>
        <p className="text-sm text-zinc-400 mb-5">Delete <span className="text-zinc-200 font-medium">{confirmDeleteExpense?.title}</span>? This will recalculate balances.</p>
        <div className="flex gap-2 justify-end">
          <button onClick={() => setConfirmDeleteExpense(null)} className="px-4 py-2 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 transition">Cancel</button>
          <button onClick={deleteExpense} disabled={busy} className="px-4 py-2 rounded-lg text-sm bg-rose-600 hover:bg-rose-500 text-white font-medium disabled:opacity-60 transition">{busy ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  )
}
