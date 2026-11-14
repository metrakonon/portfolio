import { PortfolioHeader } from './PortfolioHeader'
import { PortfolioSection } from './PortfolioSection'
import { HillsideScene } from './scene/HillsideScene'

const sections = [
  { id: 'intro', title: 'Metrakon', eyebrow: 'Portfolio', lines: ['A few words go here.'] },
  { id: 'about', title: 'About', eyebrow: 'A little context', lines: ['Some notes for later.', 'More to come.'] },
  { id: 'projects', title: 'Projects', eyebrow: 'Work in progress', lines: ['Something goes here.'] },
  { id: 'contact', title: 'Contact', eyebrow: 'Say hello', lines: ['Details to come.'] },
] as const

export function Portfolio() {
  return (
    <div className="portfolio">
      <HillsideScene />
      <div className="portfolio-overlay">
        <a className="skip-link" href="#portfolio-content">Skip to content</a>
        <PortfolioHeader />
        <main id="portfolio-content" tabIndex={-1}>
          {sections.map((section, index) => <PortfolioSection key={section.id} {...section} index={index} />)}
        </main>
      </div>
    </div>
  )
}
