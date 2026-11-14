import { portfolioSections } from '../../portfolioSections'

type PortfolioSectionProps = {
  id: (typeof portfolioSections)[number]['id']
  index: number
  title: string
  eyebrow: string
  lines: readonly string[]
}

export function PortfolioSection({ id, index, title, eyebrow, lines }: PortfolioSectionProps) {
  const Heading = id === 'intro' ? 'h1' : 'h2'
  const nextSection = portfolioSections[index + 1]

  return (
    <section className={`portfolio-section section-${id}`} id={id} aria-labelledby={`${id}-title`}>
      <div className="section-content">
        <p className="section-eyebrow">{eyebrow}</p>
        <Heading id={`${id}-title`}>{title}</Heading>
        {lines.length > 0 && (
          <div className="section-caption">
            <p>{lines.map((line, lineIndex) => <span key={lineIndex}>{line}</span>)}</p>
          </div>
        )}
      </div>
      <div className="section-footer">
        <span className="footer-label">{String(index + 1).padStart(2, '0')} / 04</span>
        <a className="footer-label" href={nextSection ? `#${nextSection.id}` : '#intro'}>
          {nextSection ? 'Next section' : 'Back to top'}
        </a>
      </div>
    </section>
  )
}
