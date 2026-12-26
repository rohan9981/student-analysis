import data from './data/cohorts.json'
import { Bars, Card } from './charts.jsx'
import { BELIEFS, Compare, Header, Section, Stat, byPct, distTable, list, lower, pct } from './shared.jsx'

// Starting points for discussion, one per motivation students can pick.
const IDEAS = {
  'Building a career': 'Bring career conversations, alumni contact and live projects forward in the year.',
  'Academic achievement': 'Offer study-skills sessions and make faculty office hours easy to use.',
  'Financial stability': 'Run practical sessions on personal finance, scholarships and paid internships.',
  'Finding my purpose': 'Give students guided time to reflect, with a mentor to talk it through.',
  'Understanding myself better': 'Offer mentoring and small-group reflection on strengths and interests.',
  'Relationships & belonging': 'Support peer groups, clubs and mixed-team work early in the term.',
  'Making something meaningful': 'Link coursework to community or start-up projects students can own.',
}

export default function Leadership({ index, setIndex }) {
  const { cohorts, minGroup } = data
  const c = cohorts[index]
  const motives = c.motives.items.map((m) => ({ ...m, label: m.name })).sort(byPct)
  const top = motives.filter((m) => m.pct != null && IDEAS[m.name]).slice(0, 3)
  const top3 = c.values.map((v) => ({ label: v.name, ...v.top3 })).sort(byPct)
  const beliefs = c.selfBelief.items.map((b, i) => ({ ...b, label: BELIEFS[i] })).sort((a, b) => b.mean - a.mean)
  const weakest = lower(beliefs.at(-1).label)

  const share = (label, short, x) => (x.high.pct == null
    ? <Stat label={`${short}, average`} value={x.mean.toFixed(1)} of="5" />
    : <Stat label={label} value={`${Math.round(x.high.pct)}%`} />)

  const ideas = [
    ...top.map((m) => [`${Math.round(m.pct)}% chose “${m.name}”`, IDEAS[m.name]]),
    [`Students are least sure they can “${weakest}”`, 'Give them low-stakes practice with feedback, in class or with a mentor.'],
    ['Some students may be struggling', 'Tell every student where to find support. This survey should not be used to look for individuals.'],
  ]

  return (
    <>
      <Header title="Student snapshot" cohorts={cohorts} index={index} setIndex={setIndex} />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Students who answered" value={c.n} />
          {share('Feel energized or at their best', 'Wellbeing', c.wellbeing)}
          {share('Feel clear about what they want', 'Clarity', c.clarity)}
          <Stat label="Average self-belief" value={c.selfBelief.mean.toFixed(0)} of="40" />
        </div>
        <p className="mt-4 max-w-3xl text-lg">
          Asked what is pulling at them, students most often chose {list(top.map((m) => `“${m.name}”`))}. The values
          most often in their top three are {list(top3.filter((v) => v.pct != null).slice(0, 3).map((v) => v.label))}.
        </p>

        <section className="mt-10">
          <h2 className="text-xl font-bold">Ideas to discuss</h2>
          <p className="mt-1 text-ink2">Starting points for a conversation, not proven solutions.</p>
          <ul className="mt-4 divide-y divide-edge rounded-xl border border-edge bg-white">
            {ideas.map(([finding, idea]) => (
              <li key={finding} className="grid gap-1 p-5 md:grid-cols-[2fr_3fr] md:gap-6">
                <p className="font-semibold">{finding}</p>
                <p className="text-ink2">{idea}</p>
              </li>
            ))}
          </ul>
        </section>

        {cohorts.length > 1 && <Compare cohorts={cohorts} />}

        <Section title="The answers in detail">
          <Card title="Overall, I’d say I’m…" note={`Share of ${c.wellbeing.n} students`} table={distTable(c.wellbeing.dist)}>
            <Bars rows={[...c.wellbeing.dist].reverse()} minGroup={minGroup} />
          </Card>
          <Card title="Right now, what I want feels…" note={`Share of ${c.clarity.n} students`} table={distTable(c.clarity.dist)}>
            <Bars rows={[...c.clarity.dist].reverse()} minGroup={minGroup} />
          </Card>
          <Card title="What’s pulling at me right now" note={`Share of the ${c.motives.n} who answered; several choices allowed`}
            table={{ head: ['Pull', 'Students', 'Share'], rows: motives.map((m) => [m.name, m.count ?? 'hidden', pct(m)]) }}>
            <Bars rows={motives} minGroup={minGroup} />
          </Card>
          <Card title="Values in the top three" note={`Share of ${c.n} students`}
            table={{ head: ['Value', 'Students', 'Share'], rows: top3.map((v) => [v.label, v.count ?? 'hidden', pct(v)]) }}>
            <Bars rows={top3} minGroup={minGroup} />
          </Card>
        </Section>

        <section className="mt-10 max-w-3xl">
          <h2 className="text-xl font-bold">How to read this</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink2">
            <li>These are students’ own answers at one point in time. They are not a diagnosis.</li>
            <li>Only students who finished the IGNIQ onboarding are included, so others may feel differently.</li>
            <li>Answers chosen by fewer than {minGroup} students are joined with a neighbour or hidden, to protect privacy.</li>
          </ul>
        </section>
      </main>
    </>
  )
}
