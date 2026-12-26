import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  LogOut,
  Wallet,
  Users,
  TrendingUp,
  Crown,
  Trash2,
  X,
  ArrowRight,
} from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatMoney, initials } from "../utils";

function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl animate-fade-slide">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function HomePage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    const timer = setTimeout(() => setSlow(true), 3000);
    try {
      const { data } = await api.get("/groups");
      setGroups(data.groups || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load groups.");
    } finally {
      clearTimeout(timer);
      setSlow(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description || "").toLowerCase().includes(q),
    );
  }, [groups, query]);

  const stats = useMemo(() => {
    const totalSpend = groups.reduce(
      (s, g) => s + Number(g.totalSpend || 0),
      0,
    );
    const owned = groups.filter((g) => g.role === "owner").length;
    return {
      count: groups.length,
      totalSpend,
      owned,
      shared: groups.length - owned,
    };
  }, [groups]);

  const createGroup = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error("Group name must be at least 2 characters.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/groups", {
        name: form.name.trim(),
        description: form.description.trim(),
      });
      const created = {
        ...data.group,
        memberCount: data.group.members?.length || 1,
        role: "owner",
        totalSpend: 0,
      };
      setGroups((g) => [created, ...g]);
      setShowCreate(false);
      setForm({ name: "", description: "" });
      toast.success("Plan created.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not create group.");
    } finally {
      setBusy(false);
    }
  };

  const deleteGroup = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.delete(`/groups/${confirmDelete._id}`);
      setGroups((g) => g.filter((x) => x._id !== confirmDelete._id));
      toast.success("Group deleted.");
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not delete group.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
              <Wallet size={18} />
            </div>
            <span className="font-semibold text-lg tracking-tight">
              ClearTab
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-sm text-zinc-300">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="w-8 h-8 rounded-full border border-zinc-700"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-medium">
                  {initials(user?.name)}
                </div>
              )}
              <span className="max-w-[160px] truncate">{user?.name}</span>
            </div>
            <button
              onClick={logout}
              className="text-zinc-400 hover:text-white hover:bg-zinc-800 p-2 rounded-lg transition"
              title="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {slow && loading && (
          <div className="mb-6 bg-amber-500/10 border border-amber-500/20 text-amber-200 rounded-lg px-4 py-3 text-sm">
            Waking up free server... this can take up to a minute on first load.
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold">Your plans</h1>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition"
          >
            <Plus size={16} /> Create Plan
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {[
            {
              label: "Total Plans",
              value: stats.count,
              icon: Wallet,
              tone: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
            },
            {
              label: "Total Managed Spend",
              value: formatMoney(stats.totalSpend),
              icon: TrendingUp,
              tone: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
            },
            {
              label: "Owned",
              value: stats.owned,
              icon: Crown,
              tone: "text-amber-400 bg-amber-500/10 border-amber-500/20",
            },
            {
              label: "Shared With You",
              value: stats.shared,
              icon: Users,
              tone: "text-sky-400 bg-sky-500/10 border-sky-500/20",
            },
          ].map((k) => (
            <div
              key={k.label}
              className="bg-zinc-900 border border-zinc-800 rounded-xl p-4"
            >
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3 ${k.tone}`}
              >
                <k.icon size={18} />
              </div>
              <div className="text-xl font-semibold">
                {loading ? "—" : k.value}
              </div>
              <div className="text-xs text-zinc-500 mt-1">{k.label}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-md">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search plans..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-10 text-center">
            <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center mx-auto mb-4 text-zinc-400">
              <Users size={22} />
            </div>
            <h3 className="font-semibold mb-1">
              {groups.length === 0 ? "No plans yet" : "No matching plans"}
            </h3>
            <p className="text-sm text-zinc-400 mb-5">
              {groups.length === 0
                ? "Create a plan to start splitting expenses with roommates or trip buddies."
                : "Try a different search."}
            </p>
            {groups.length === 0 && (
              <button
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
              >
                <Plus size={16} /> Create your first plan
              </button>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((g) => (
              <div
                key={g._id}
                className="group bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl p-5 transition cursor-pointer flex flex-col"
                onClick={() => nav(`/groups/${g._id}`)}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold truncate">{g.name}</h3>
                      <span
                        className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full border ${g.role === "owner" ? "bg-amber-500/10 text-amber-300 border-amber-500/20" : "bg-zinc-800 text-zinc-300 border-zinc-700"}`}
                      >
                        {g.role}
                      </span>
                    </div>
                    {g.description && (
                      <p className="text-sm text-zinc-400 line-clamp-2">
                        {g.description}
                      </p>
                    )}
                  </div>
                  {g.role === "owner" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete(g);
                      }}
                      className="text-zinc-500 hover:text-rose-400 p-1.5 rounded-md hover:bg-rose-500/10 transition"
                      title="Delete group"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                <div className="flex items-center -space-x-2 mb-4 mt-1">
                  {(g.members || []).slice(0, 4).map((m) => (
                    <div
                      key={m.email}
                      title={`${m.name} (${m.email})`}
                      className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-900 flex items-center justify-center text-[10px] font-medium text-zinc-300"
                    >
                      {initials(m.name)}
                    </div>
                  ))}
                  {(g.members || []).length > 4 && (
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-900 flex items-center justify-center text-[10px] text-zinc-400">
                      +{g.members.length - 4}
                    </div>
                  )}
                  <span className="pl-4 text-xs text-zinc-500">
                    {g.memberCount || g.members?.length || 0} members
                  </span>
                </div>
                <div className="mt-auto flex items-center justify-between pt-3 border-t border-zinc-800">
                  <div>
                    <div className="text-xs text-zinc-500">Total spend</div>
                    <div className="text-sm font-semibold text-emerald-400">
                      {formatMoney(g.totalSpend || 0)}
                    </div>
                  </div>
                  <span className="text-zinc-500 group-hover:text-indigo-400 transition flex items-center gap-1 text-sm">
                    Open <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Modal
        open={showCreate}
        title="Create a new plan"
        onClose={() => setShowCreate(false)}
      >
        <form onSubmit={createGroup} className="space-y-4">
          <label className="block">
            <span className="text-sm text-zinc-300 mb-1.5 block">
              Plan name
            </span>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Goa Trip / Flat 402"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
              maxLength={60}
            />
          </label>
          <label className="block">
            <span className="text-sm text-zinc-300 mb-1.5 block">
              Description (optional)
            </span>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="What's this plan for?"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition resize-none h-24"
              maxLength={200}
            />
          </label>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:opacity-60 transition"
            >
              {busy ? "Creating..." : "Create plan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!confirmDelete}
        title="Delete plan?"
        onClose={() => setConfirmDelete(null)}
      >
        <p className="text-sm text-zinc-400 mb-5">
          This will permanently delete{" "}
          <span className="text-zinc-200 font-medium">
            {confirmDelete?.name}
          </span>{" "}
          and all its expenses. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => setConfirmDelete(null)}
            className="px-4 py-2 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={deleteGroup}
            disabled={busy}
            className="px-4 py-2 rounded-lg text-sm bg-rose-600 hover:bg-rose-500 text-white font-medium disabled:opacity-60 transition"
          >
            {busy ? "Deleting..." : "Delete plan"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
