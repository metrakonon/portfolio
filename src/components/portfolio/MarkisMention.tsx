export function MarkisMention({ demo }: { demo?: string }) {
  return (
    <span className="markis-mention">
      {demo ? (
        <a href={demo} target="_blank" rel="noreferrer">Markis <span aria-hidden="true">↗</span></a>
      ) : (
        <strong tabIndex={0}>Markis</strong>
      )}
      <span className="markis-portrait">
        <img src="/image/him.jpg" alt="Markis the cat" />
      </span>
    </span>
  )
}
