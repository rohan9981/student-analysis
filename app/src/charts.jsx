import { useState } from 'react'

export function Card({ title, note, table, children, className = '' }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className={`min-w-0 rounded-xl border border-edge bg-white p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">{title}</h3>
          {note && <p className="mt-1 text-sm text-ink2">{note}</p>}
        </div>
        {table && (
          <button
            onClick={() => setAsTable(!asTable)}
            aria-pressed={asTable}
            className="shrink-0 cursor-pointer rounded-md border border-edge px-2.5 py-1 text-xs text-ink2 hover:border-teal hover:text-ink"
          >
            {asTable ? 'Show chart' : 'Show table'}
          </button>
        )}
      </div>
      {asTable ? <Table {...table} /> : children}
    </section>
  )
}

export function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-edge text-ink2">
            {head.map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-edge/60 last:border-0">
              {r.map((c, j) => <td key={j} className="py-2 pr-4 tabular-nums">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// One chart row: the whole row is the hover and keyboard target.
function Row({ label, value, tip, children }) {
  return (
    <div
      tabIndex={0}
      aria-label={`${label}: ${tip}`}
      className="group relative grid grid-cols-[minmax(0,9.5rem)_1fr_3.25rem] items-center gap-3 rounded outline-offset-2 hover:bg-cream sm:grid-cols-[minmax(0,12.5rem)_1fr_3.25rem]"
    >
      <span className="py-1.5 text-sm leading-snug">{label}</span>
      <div className="relative h-full min-h-8">{children}</div>
      <span className="text-right text-sm font-medium tabular-nums">{value}</span>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 z-10 hidden max-w-xs rounded-md bg-navy px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block group-focus:block"
      >
        {tip}
      </span>
    </div>
  )
}

export function Bars({ rows, minGroup, unit = 'students' }) {
  return (
    <div>
      {rows.map((r) => (
        <Row
          key={r.label}
          label={r.label}
          value={r.pct == null ? 'hidden' : `${Math.round(r.pct)}%`}
          tip={r.pct == null
            ? `Hidden to protect privacy (groups under ${minGroup})`
            : `${r.count} ${unit}, 95% range ${Math.round(r.lo)} to ${Math.round(r.hi)}%`}
        >
          <div className="absolute inset-y-1.5 left-0 w-px bg-ink2/40" />
          {r.pct != null && (
            <div className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-r bg-teal" style={{ width: `${r.pct}%` }} />
          )}
        </Row>
      ))}
    </div>
  )
}

export function Dots({ rows, min, max, digits = 2 }) {
  const at = (v) => `${(100 * (Math.min(max, Math.max(min, v)) - min)) / (max - min)}%`
  const step = max - min > 10 ? 10 : 1
  const ticks = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step)
  return (
    <div>
      {rows.map((r) => (
        <Row
          key={r.label}
          label={r.label}
          value={r.mean.toFixed(digits)}
          tip={`Average ${r.mean.toFixed(digits)}, 95% range ${r.lo.toFixed(digits)} to ${r.hi.toFixed(digits)}, ${r.n} answers`}
        >
          {ticks.map((t) => (
            <div key={t} className="absolute inset-y-0 w-px bg-edge" style={{ left: at(t) }} />
          ))}
          <div
            className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-tealsoft"
            style={{ left: at(r.lo), right: `calc(100% - ${at(r.hi)})` }}
          />
          <div
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal ring-2 ring-white"
            style={{ left: at(r.mean) }}
          />
        </Row>
      ))}
      <div className="grid grid-cols-[minmax(0,9.5rem)_1fr_3.25rem] gap-3 text-xs text-ink2 sm:grid-cols-[minmax(0,12.5rem)_1fr_3.25rem]">
        <span />
        <div className="relative h-5">
          {ticks.map((t) => (
            <span key={t} className="absolute top-1 -translate-x-1/2 tabular-nums" style={{ left: at(t) }}>
              {t}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  )
}
