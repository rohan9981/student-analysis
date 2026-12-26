import { useState } from 'react'
import data from './data/cohorts.json'
import { Bars, Card, Dots, Table } from './charts.jsx'

const BELIEFS = [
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

const range = (x, d = 2) => `${x.lo.toFixed(d)} to ${x.hi.toFixed(d)}`
const pct = (x) => (x.pct == null ? 'hidden' : `${x.pct}%`)
const lower = (s) => s[0].toLowerCase() + s.slice(1)
const byPct = (a, b) => (b.pct ?? -1) - (a.pct ?? -1)
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)

function Status({ ok, yes = 'OK', no = 'Attention' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
      <span aria-hidden>{ok ? '✓' : '!'}</span>{ok ? yes : no}
    </span>
  )
}

function Section({ title, intro, children }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">{title}</h2>
      {intro && <p className="mt-1 max-w-3xl text-ink2">{intro}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  )
}

function Stat({ label, value, of, x, digits = 2 }) {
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

const distTable = (d) => ({
  head: ['Answer', 'Students', 'Share'],
  rows: d.map((x) => [x.label, x.count, pct(x)]),
})

function Compare({ cohorts }) {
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

export default function App() {
  const [index, setIndex] = useState(0)
  const { cohorts, minGroup, generated } = data
  const c = cohorts[index]
  const motives = c.motives.items.map((m) => ({ ...m, label: m.name })).sort(byPct)
  const values = c.values.map((v) => ({ ...v, label: v.name })).sort((a, b) => b.mean - a.mean)
  const top3 = c.values.map((v) => ({ label: v.name, ...v.top3 })).sort(byPct)
  const beliefs = c.selfBelief.items.map((b, i) => ({ ...b, label: BELIEFS[i] })).sort((a, b) => b.mean - a.mean)
  const { best } = c.ml

  const readiness = [
    ['Cohort averages and comparisons', true, 'Shown on this page, with ranges.'],
    ['Student segments (clustering)', c.ml.segmentsReady,
      `Best grouping scores ${best.stability.toFixed(2)} for stability (needs 0.75) and ${best.separation.toFixed(2)} for separation, against ${best.shuffled.toFixed(2)} on shuffled data. Needs at least 300 students; this cohort has ${c.n}.`],
    ['Change over time', false, 'Needs the same students to answer again.'],
    ['Predicting later wellbeing or outcomes', false, 'Needs a later outcome to predict, and a separate cohort to test on.'],
  ]

  return (
    <>
      <header className="bg-linear-to-r from-navy to-navy2 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="text-sm font-bold tracking-wide text-tealsoft">IGNIQ</p>
            <h1 className="text-2xl font-bold">Cohort snapshot</h1>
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

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Students" value={c.n} />
          <Stat label="Wellbeing" value={c.wellbeing.mean.toFixed(2)} of="5" x={c.wellbeing} />
          <Stat label="Clarity about what they want" value={c.clarity.mean.toFixed(2)} of="5" x={c.clarity} />
          <Stat label="Self-belief" value={c.selfBelief.mean.toFixed(1)} of="40" x={c.selfBelief} digits={1} />
        </div>

        <div className="mt-4 rounded-xl border border-edge bg-white p-5">
          <h2 className="font-semibold">In short</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>The strongest pulls right now are {list(motives.filter((m) => m.pct != null && m.name !== 'Not sure yet').slice(0, 3).map((m) => `${m.name.toLowerCase()} (${Math.round(m.pct)}%)`))}.</li>
            <li>Students most often put {list(top3.filter((v) => v.pct != null).slice(0, 3).map((v) => v.label))} in their top three values.</li>
            <li>Self-belief is strongest for “{lower(beliefs[0].label)}” and weakest for “{lower(beliefs.at(-1).label)}”.</li>
            <li>Students who feel stretched or depleted: {c.wellbeing.low}. Make sure support is easy for everyone to find.</li>
          </ul>
          <p className="mt-3 text-sm text-ink2">These are students’ own answers at one point in time. They are not a diagnosis.</p>
        </div>

        {cohorts.length > 1 && <Compare cohorts={cohorts} />}

        <Section title="How students are doing" intro={`Neighbouring answers are joined when fewer than ${minGroup} students chose one.`}>
          <Card title="Overall, I’d say I’m…" note={`Share of ${c.wellbeing.n} students`} table={distTable(c.wellbeing.dist)}>
            <Bars rows={[...c.wellbeing.dist].reverse()} minGroup={minGroup} />
          </Card>
          <Card title="Right now, what I want feels…" note={`Share of ${c.clarity.n} students`} table={distTable(c.clarity.dist)}>
            <Bars rows={[...c.clarity.dist].reverse()} minGroup={minGroup} />
          </Card>
        </Section>

        <Section title="What drives them">
          <Card title="What’s pulling at me right now" note={`Share of the ${c.motives.n} who answered; several choices allowed`}
            table={{ head: ['Pull', 'Students', 'Share'], rows: motives.map((m) => [m.name, m.count ?? 'hidden', pct(m)]) }}>
            <Bars rows={motives} minGroup={minGroup} />
          </Card>
          <Card title="Values in the top three" note={`Share of ${c.n} students`}
            table={{ head: ['Value', 'Students', 'Share'], rows: top3.map((v) => [v.label, v.count ?? 'hidden', pct(v)]) }}>
            <Bars rows={top3} minGroup={minGroup} />
          </Card>
          <Card title="How much each value guides me" note="Average rating, 1 to 5. The band is the 95% range."
            table={{ head: ['Value', 'Average', '95% range', 'Answers'], rows: values.map((v) => [v.name, v.mean.toFixed(2), range(v), v.n]) }}>
            <Dots rows={values} min={1} max={5} />
          </Card>
          <Card title="Self-belief, by statement" note="Average, 1 (not at all true) to 4 (exactly true). The band is the 95% range."
            table={{ head: ['Statement', 'Average', '95% range', 'Answers'], rows: beliefs.map((b) => [b.label, b.mean.toFixed(2), range(b), b.n]) }}>
            <Dots rows={beliefs} min={1} max={4} />
          </Card>
        </Section>

        <Section title="Can we trust the data?" intro="For the IGNIQ team. Review this before sharing results.">
          <Card title="Data checks">
            <ul className="space-y-3">
              {c.quality.map((q) => (
                <li key={q.name} className="flex items-start justify-between gap-4">
                  <div><p className="text-sm font-medium">{q.name}</p><p className="text-sm text-ink2">{q.detail}</p></div>
                  <Status ok={q.ok} />
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Do the personality questions agree?" note="Each trait has two questions that should move together. This is their correlation; this dashboard withholds a trait below 0.30.">
            <Table head={['Trait', 'Correlation', 'Result']}
              rows={c.traits.map((t) => [t.trait, t.r.toFixed(2), <Status key="s" ok={t.r >= 0.3} yes="Agree" no="Too weak" />])} />
          </Card>
        </Section>

        <Section title="Machine learning readiness" intro="Each method is switched on only when the data can support it.">
          <Card title="What this data can support" className="lg:col-span-2">
            <Table head={['Analysis', 'Status', 'Why']}
              rows={readiness.map(([name, ok, why]) => [name, <Status key="s" ok={ok} yes="Ready" no="Not yet" />, why])} />
          </Card>
          <Card title="Segment test in detail" className="lg:col-span-2"
            note="Stability: how often the same groups return on resampled data (1 = always). Separation should clearly beat shuffled data.">
            <Table head={['Groups tried', 'Stability', 'Separation', 'Separation when shuffled']}
              rows={c.ml.clusters.map((r) => [r.k, r.stability.toFixed(2), r.separation.toFixed(2), r.shuffled.toFixed(2)])} />
          </Card>
        </Section>

        <footer className="mt-10 border-t border-edge pt-4 text-sm text-ink2">
          Cohort totals only: no student IDs or individual answers are stored in this file. Generated {generated}.
        </footer>
      </main>
    </>
  )
}
