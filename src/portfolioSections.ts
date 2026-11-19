export const portfolioSections = [
  { id: 'intro', label: 'Intro' },
  { id: 'about', label: 'About' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
] as const

export function scrollToPortfolioSection(id: (typeof portfolioSections)[number]['id']) {
  window.scrollTo({ top: getSectionScrollPositions()[id] })
}

export function getSectionScrollPositions() {
  const root = document.documentElement
  const inset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
  const maxScroll = Math.max(0, root.scrollHeight - root.clientHeight)
  const position = (id: string, fallback: number) => {
    const section = document.getElementById(id)
    const top = section ? section.getBoundingClientRect().top + window.scrollY - inset : fallback
    return Math.max(0, Math.min(top, maxScroll))
  }

  return {
    intro: 0,
    about: position('about', root.clientHeight),
    projects: position('projects', root.clientHeight * 2),
    contact: position('contact', root.clientHeight * 3),
  }
}
