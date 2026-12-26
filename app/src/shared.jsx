import { Card, Dots } from './charts.jsx'

export const BELIEFS = [
  'Solve difficult problems by trying hard',
  'Get what I want when opposed',
  'Stick to aims and reach goals',
  'Deal with unexpected events',
  'Handle unforeseen situations',
  'Solve problems with effort',
  'Stay calm in difficulty',
  'Find several solutions',
  'Think of a way out of trouble',
  'Handle whatever comes my way',
]

export const range = (x, d = 2) => `${x.lo.toFixed(d)} to ${x.hi.toFixed(d)}`
export const pct = (x) => (x.pct == null ? 'hidden' : `${x.pct}%`)
export const lower = (s) => s[0].toLowerCase() + s.slice(1)
export const byPct = (a, b) => (b.pct ?? -1) - (a.pct ?? -1)
export const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)

export function Section({ title, intro, children }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">{title}</h2>
      {intro && <p className="mt-1 max-w-3xl text-ink2">{intro}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  )
}

export function Stat({ label, value, of, x, digits = 2 }) {
  return (
    <div className="rounded-xl border border-edge bg-white p-5">
      <p className="text-sm text-ink2">{label}</p>
      <p className="mt-1 text-3xl font-bold">
        {value}{of && <span className="text-base font-medium text-ink2"> / {of}</span>}
      </p>
      {x && <p className="mt-1 text-xs text-ink2">95% range {range(x, digits)}</p>}
    </div>
  )
}

export const distTable = (d) => ({
  head: ['Answer', 'Students', 'Share'],
  rows: d.map((x) => [x.label, x.count, pct(x)]),
})

export function Compare({ cohorts }) {
  const rows = (key) => cohorts.map((c) => ({ label: c.label, ...c[key] }))
  const table = (key) => ({
    head: ['Cohort', 'Average', '95% range', 'Answers'],
    rows: rows(key).map((r) => [r.label, r.mean.toFixed(2), range(r), r.n]),
  })
  return (
    <Section title="Compare cohorts" intro="Where the ranges overlap heavily, the cohorts may not really differ.">
      <Card title="Wellbeing" note="Average, 1 to 5" table={table('wellbeing')}>
        <Dots rows={rows('wellbeing')} min={1} max={5} />
      </Card>
      <Card title="Clarity" note="Average, 1 to 5" table={table('clarity')}>
        <Dots rows={rows('clarity')} min={1} max={5} />
      </Card>
      <Card title="Self-belief" note="Average total, 10 to 40" table={table('selfBelief')}>
        <Dots rows={rows('selfBelief')} min={10} max={40} digits={1} />
      </Card>
    </Section>
  )
}

export function Header({ title, cohorts, index, setIndex }) {
  const c = cohorts[index]
  return (
      <header className="bg-linear-to-r from-navy to-navy2 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="text-sm font-bold tracking-wide text-tealsoft">IGNIQ</p>
            <h1 className="text-2xl font-bold">{title}</h1>
          </div>
          {cohorts.length > 1 ? (
            <label className="min-w-0 text-sm">
              Cohort
              <select value={index} onChange={(e) => setIndex(Number(e.target.value))}
                className="mt-1 block max-w-full rounded-md bg-white px-3 py-2 text-ink">
                {cohorts.map((x, i) => <option key={i} value={i}>{x.label}</option>)}
              </select>
            </label>
          ) : (
            <p className="text-sm text-white/80 sm:text-right">{c.institution}<br />Data from {c.downloaded}</p>
          )}
        </div>
      </header>
  )
}
