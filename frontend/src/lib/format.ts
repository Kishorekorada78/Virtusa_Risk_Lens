const numberFmt = new Intl.NumberFormat('en-US')

export function formatNumber(value: number, decimals = 0): string {
  if (decimals > 0) return value.toFixed(decimals)
  return numberFmt.format(Math.round(value))
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not yet'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not yet'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }) + ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function initialsOf(id: string): string {
  const digits = id.replace(/\D/g, '')
  return digits.length >= 2 ? digits.slice(-2) : id.slice(0, 2).toUpperCase()
}

export function initialsOfName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
