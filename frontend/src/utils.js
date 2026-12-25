export function formatMoney(amount) {
  const n = Number(amount || 0)
  return `₹${n.toFixed(2)}`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?'
}

export function displayName(group, email) {
  const m = group?.members?.find((x) => x.email === email)
  return m?.name || email
}

export function categoryColor(category) {
  const map = {
    Food: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    Travel: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Stay: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    Utilities: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Settlement: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Other: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  }
  return map[category] || map.Other
}
