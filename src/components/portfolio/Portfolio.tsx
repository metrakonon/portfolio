import { useCallback, useEffect, useRef, useState } from "react";
import { scrollToPortfolioSection } from "../../portfolioSections";
import { PortfolioHeader } from "./PortfolioHeader";
import { PortfolioSection } from "./PortfolioSection";
import { ResumeDialog } from "./ResumeDialog";
import { MarkisMention } from "./MarkisMention";
import { HillsideScene } from "./scene/HillsideScene";
import { EdgeBlur, TopBlur } from "../EdgeBlur";

const copyrightYear = new Date().getFullYear();

const sections = [
  {
    id: "intro",
    greeting: (
      <>
        <span className="text-accent">Hey,</span> I'm
      </>
    ),
    title: "Artem Kononenko.",
    eyebrow: "",
    lines: ["Full-Stack Developer. Friendly human. Future teammate."],
  },
  {
    id: "about",
    title: "About me",
    eyebrow: "",
    lines: [
      <>
        I'm a <strong>full-stack developer</strong>.
      </>,
      <>
        I mostly work with{" "}
        <strong className="text-mint">React, TypeScript, and Node.js</strong>.
        Technology has always been a genuine interest of mine, not just
        something I chose to do for a living. I enjoy seeing how quickly the
        industry evolves and how something that seemed impossible a few years
        ago can become accessible to almost anyone.
      </>,
      <>
        Outside of work, I love life, good food, spending time with people I
        care about, and of course, my cat, <MarkisMention />.
      </>,
      <>
        Favorite movies: Fight Club, The Matrix, and anything by{" "}
        <strong className="text-peach">Quentin Tarantino</strong>.
      </>,
    ],
  },
  { id: "projects", title: "Selected Works", eyebrow: "", lines: [] },
  {
    id: "contact",
    title: (
      <>
        Say <span className="text-accent">hello</span>.
      </>
    ),
    eyebrow: "",
    lines: [
      <>
        Have a job opportunity, a question, or just want to chat? Feel free to{" "}
        <strong>reach out</strong>.
      </>,
    ],
  },
] as const;

export function Portfolio() {
  const mainContent = useRef<HTMLElement>(null);
  const [sceneProgress, setSceneProgress] = useState(0);
  const [progress, setProgress] = useState(0);
  const displayedProgress = useRef(0);
  const finishLoading = useCallback(() => setSceneProgress(100), []);
  const loading = progress < 100;
  const [resumeOpen, setResumeOpen] = useState(false);

  function openResume() {
    setResumeOpen(true);
  }

  useEffect(() => {
    const start = performance.now();
    const initialProgress = displayedProgress.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = requestAnimationFrame(updateProgress);

    function updateProgress(time: number) {
      const elapsed = Math.max(0, time - start);
      const easing = 1 - (1 - Math.min(elapsed / 280, 1)) ** 2;
      const animatedProgress =
        initialProgress + (sceneProgress - initialProgress) * easing;
      const nextProgress = motion.matches
        ? sceneProgress
        : Math.floor(animatedProgress);

      displayedProgress.current = Math.max(
        displayedProgress.current,
        nextProgress,
      );
      setProgress(displayedProgress.current);
      if (displayedProgress.current < sceneProgress)
        frame = requestAnimationFrame(updateProgress);
    }

    return () => cancelAnimationFrame(frame);
  }, [sceneProgress]);

  return (
    <div className="portfolio">
      <HillsideScene onProgress={setSceneProgress} onSettled={finishLoading} />
      <EdgeBlur />
      <div className="portfolio-overlay" inert={loading}>
        <button
          className="skip-link"
          type="button"
          onClick={() => {
            mainContent.current?.focus({ preventScroll: true });
            mainContent.current?.scrollIntoView();
          }}
        >
          Skip to content
        </button>
        <PortfolioHeader onOpenResume={openResume} />
        <main id="portfolio-content" ref={mainContent} tabIndex={-1}>
          {sections.map((section) => (
            <PortfolioSection
              key={section.id}
              {...section}
              onOpenResume={openResume}
            />
          ))}
        </main>
        <footer className="portfolio-footer">
          <div className="portfolio-footer-content">
            <p>Designed and developed by Artem Kononenko © {copyrightYear}·</p>
            <button
              type="button"
              onClick={() => scrollToPortfolioSection("intro")}
            >
              Back to top <span aria-hidden="true">↑</span>
            </button>
          </div>
        </footer>
        <TopBlur />
        <ResumeDialog open={resumeOpen} onClose={() => setResumeOpen(false)} />
      </div>
      <div
        className="portfolio-loader"
        data-loading={loading}
        aria-hidden={!loading}
      >
        <div className="portfolio-loader-content">
          <p>
            <span>Loading…</span>
            <span aria-hidden="true">{progress}%</span>
          </p>
          <div
            className="portfolio-loader-track"
            role="progressbar"
            aria-label="Loading scene"
            aria-valuenow={progress}
          >
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
