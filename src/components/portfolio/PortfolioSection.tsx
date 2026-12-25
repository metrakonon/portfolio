import type { ReactNode } from 'react'
import type { portfolioSections } from '../../portfolioSections'
import { ContactLinks } from './ContactLinks'
import { MarkisMention } from './MarkisMention'
import { ProjectVideo } from './ProjectVideo'

const projects = [
  { name: 'Markis', category: 'Notes & Mood Boards', description: 'Notes and mood boards on one open canvas. Write, sketch, drop in images, and connect ideas, in the browser or on desktop.', stack: ['React', 'TypeScript', 'Electron', 'SQLite'], video: '/image/markis.webm', demo: 'https://markis.pages.dev/', github: 'https://github.com/metrakonon/markis' },
  { name: 'Phone Catalog', category: 'Online Store · Team Project', description: 'A storefront for phones, tablets, and accessories, with search, favorites, a cart, and light and dark themes.', stack: ['React', 'TypeScript', 'Zustand', 'Sass'], video: '/image/store.webm', demo: 'https://fs-mar24-kyrylos-witnesses.github.io/phone-catalog/', github: 'https://github.com/fs-mar24-kyrylos-witnesses/phone-catalog' },
] as const

const aboutQuotes = [
  { text: "I'm trying real hard to be the shepherd.", attribution: 'Jules, Pulp Fiction', accent: 'peach' },
  { text: 'There is no spoon.', attribution: 'The Matrix', accent: 'mint' },
  { text: "This is your life, and it's ending one minute at a time.", attribution: 'Fight Club', accent: 'pink' },
] as const

type PortfolioSectionProps = {
  id: (typeof portfolioSections)[number]['id']
  title: ReactNode
  greeting?: ReactNode
  eyebrow: string
  lines: readonly ReactNode[]
}

export function PortfolioSection({ id, title, greeting, eyebrow, lines }: PortfolioSectionProps) {
  const Heading = id === 'intro' ? 'h1' : 'h2'

  return (
    <section className={`portfolio-section section-${id}`} id={id} aria-labelledby={`${id}-title`}>
      <div className="section-content">
        {eyebrow && <p className="section-eyebrow">{eyebrow}</p>}
        <Heading id={`${id}-title`}>
          {greeting && <span className="intro-greeting">{greeting}</span>}
          {title}
        </Heading>
        {lines.length > 0 && (
          <div className="section-caption">
            {lines.map((line, lineIndex) => <p key={lineIndex}>{line}</p>)}
          </div>
        )}
        {id === 'about' && (
          <div className="about-quotes">
            {aboutQuotes.map(({ text, attribution, accent }) => (
              <figure className="about-quote" data-accent={accent} key={attribution}>
                <blockquote>“{text}”</blockquote>
                <figcaption>— {attribution}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {id === 'contact' && <ContactLinks />}
        {id === 'projects' && (
          <div className="project-list">
            {projects.map((project) => (
              <article className="project" key={project.name}>
                <a className="project-preview" href={project.demo} target="_blank" rel="noreferrer" aria-label={`${project.name} live demo`}>
                  <ProjectVideo src={project.video} />
                </a>
                <div className="project-details">
                  <p className="project-category">{project.category}</p>
                  <h3>
                    {project.name === 'Markis' ? (
                      <MarkisMention demo={project.demo} />
                    ) : (
                      <a href={project.demo} target="_blank" rel="noreferrer">{project.name} <span aria-hidden="true">↗</span></a>
                    )}
                  </h3>
                  <p className="project-description">{project.description}</p>
                  <p className="project-stack">{project.stack.join(' · ')}</p>
                  <div className="project-links">
                    <a href={project.demo} target="_blank" rel="noreferrer" aria-label={`${project.name} live demo`}>Live demo ↗</a>
                    <a href={project.github} target="_blank" rel="noreferrer" aria-label={`${project.name} on GitHub`}>GitHub ↗</a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
