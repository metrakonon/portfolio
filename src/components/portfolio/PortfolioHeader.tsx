import { useEffect, useState } from 'react'
import { portfolioSections } from '../../portfolioSections'

export function PortfolioHeader() {
  const [activeSection, setActiveSection] = useState('intro')

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActiveSection(entry.target.id)
      }
    }, { rootMargin: '-35% 0px -45% 0px' })
    for (const section of portfolioSections) {
      const element = document.getElementById(section.id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])

  return (
    <header className="portfolio-header">
      <a className="wordmark" href="#intro" aria-label="Metrakon, home">M<span>·</span></a>
      <nav aria-label="Main" className="portfolio-nav">
        {portfolioSections.map(({ id, label }) => (
          <a key={id} href={`#${id}`} aria-current={activeSection === id ? 'location' : undefined}>{label}</a>
        ))}
      </nav>
    </header>
  )
}
