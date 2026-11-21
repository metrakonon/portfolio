import { useEffect, useState } from 'react'
import { getSectionScrollPositions, portfolioSections, scrollToPortfolioSection } from '../../portfolioSections'

export function PortfolioHeader({ onOpenResume }: { onOpenResume: () => void }) {
  const [activeSection, setActiveSection] = useState('intro')

  useEffect(() => {
    let positions = getSectionScrollPositions()
    const updateActiveSection = () => {
      const active = portfolioSections.findLast(({ id }) => window.scrollY + 1 >= positions[id])
      setActiveSection(active?.id ?? 'intro')
    }
    const updatePositions = () => {
      positions = getSectionScrollPositions()
      updateActiveSection()
    }
    const observer = new ResizeObserver(updatePositions)
    const main = document.getElementById('portfolio-content')
    if (main) observer.observe(main)
    updateActiveSection()
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    window.addEventListener('resize', updatePositions)

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updateActiveSection)
      window.removeEventListener('resize', updatePositions)
    }
  }, [])

  return (
    <header className="portfolio-header">
      <nav aria-label="Main" className="portfolio-nav">
        {portfolioSections.filter(({ id }) => id !== 'intro').map(({ id, label }) => (
          <button className="portfolio-nav-item" key={id} type="button" onClick={() => scrollToPortfolioSection(id)} aria-current={activeSection === id ? 'location' : undefined}>{id === 'projects' ? 'Work' : label}</button>
        ))}
        <button className="resume-button" type="button" aria-haspopup="dialog" onClick={onOpenResume}>Resume</button>
      </nav>
    </header>
  )
}
