import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Leadership from './Leadership.jsx'
import './index.css'

const TABS = [['#team', 'IGNIQ team', App], ['#leadership', 'Leadership', Leadership]]
const current = () => (TABS.some(([hash]) => hash === location.hash) ? location.hash : '#team')

// Team file only: both views, on the same cohort, so they can be compared.
function Tabbed() {
  const [tab, setTab] = useState(current)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const follow = () => { setTab(current()); window.scrollTo(0, 0) }
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])
  const View = TABS.find(([hash]) => hash === tab)[2]
  return (
    <>
      <nav aria-label="Dashboard view" className="sticky top-0 z-20 border-b border-edge bg-white">
        <div className="mx-auto flex max-w-6xl gap-6 px-5">
          {TABS.map(([hash, name]) => (
            <a key={hash} href={hash} aria-current={tab === hash ? 'page' : undefined}
              className={`border-b-3 py-3 text-sm font-semibold ${tab === hash ? 'border-teal text-ink' : 'border-transparent text-ink2 hover:text-ink'}`}>
              {name}
            </a>
          ))}
        </div>
      </nav>
      <View index={index} setIndex={setIndex} />
    </>
  )
}

function Standalone() {
  const [index, setIndex] = useState(0)
  return <Leadership index={index} setIndex={setIndex} />
}

createRoot(document.getElementById('root')).render(__LEADERSHIP__ ? <Standalone /> : <Tabbed />)
