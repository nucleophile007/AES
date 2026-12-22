"use client";

import { readApiJson } from "@/lib/api-response";
import React from "react";
import { ArrowDown, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useSWR from "swr";
import ParentTestimonialCoverflow from "@/components/home/ParentTestimonialCoverflow";

interface StudentStory {
  id: number;
  title: string | null;
  studentName: string | null;
  before: string;
  after: string;
  school: string | null;
  grade: string | null;
}

interface StudentStoriesResponse {
  success: boolean;
  stories: StudentStory[];
  message?: string;
}

const fetcher = async (url: string): Promise<StudentStoriesResponse> => {
  const response = await fetch(url);
  const data = await readApiJson<StudentStoriesResponse>(response);

  if (!response.ok || !data?.success) {
    throw new Error(data?.message || "Student stories couldn't be loaded right now. Please try again.");
  }

  return data;
};

function StudentStoryCard({
  story,
  index,
  total,
}: {
  story: StudentStory;
  index: number;
  total: number;
}) {
  const studentName = story.studentName?.trim() || "AES Student";
  const storyTitle = story.title?.trim();
  const details = [story.grade, story.school].filter(Boolean).join(" · ");

  return (
    <div className="h-full rounded-[26px] bg-gradient-to-br from-[#F4BE4A]/35 via-slate-600/20 to-sky-400/30 p-px shadow-[0_22px_60px_rgba(2,6,23,0.5)]">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[25px] border border-slate-700/70 bg-slate-800/95 p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-sky-300">Student journey</p>
          {total > 1 && (
            <span className="shrink-0 rounded-full border border-slate-600/80 bg-slate-900/60 px-2.5 py-1 text-[10px] font-semibold tabular-nums tracking-[0.16em] text-slate-300">
              {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
            </span>
          )}
        </div>

        {storyTitle && (
          <div className="mb-2 shrink-0 px-1">
            <h3 className="line-clamp-2 text-lg font-bold leading-tight tracking-tight text-white sm:text-xl">
              {storyTitle}
            </h3>
            <span className="mt-1.5 block h-0.5 w-10 rounded-full bg-sky-300" aria-hidden="true" />
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-r-2xl border-l-[3px] border-amber-500 bg-gradient-to-br from-yellow-50 via-amber-100 to-yellow-200 px-4 py-3 text-amber-950 shadow-inner sm:px-5">
            <p className="mb-1.5 shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-800 sm:text-[11px]">
              Before <span className="ml-1 font-medium tracking-normal text-amber-800/70">· where it started</span>
            </p>
            <AutoFitStoryText text={story.before || "Before story not available."} className="text-amber-950" />
          </section>

          <div className="flex h-7 shrink-0 items-center gap-2 px-3" aria-hidden="true">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-300/40 to-sky-300/50" />
            <span className="flex items-center gap-1.5 rounded-full border border-slate-600/80 bg-slate-900 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-300">
              <ArrowDown className="h-3 w-3 text-sky-300" />
              The shift
            </span>
            <span className="h-px flex-1 bg-gradient-to-r from-sky-300/50 via-sky-300/30 to-transparent" />
          </div>

          <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50 via-sky-100 to-sky-300 px-4 py-3 text-sky-950 shadow-[0_12px_30px_rgba(56,189,248,0.12)] sm:px-5">
            <div className="pointer-events-none absolute -bottom-12 -right-8 h-32 w-32 rounded-full bg-white/45 blur-2xl" />
            <p className="relative mb-1.5 shrink-0 text-[10px] font-extrabold uppercase tracking-[0.2em] text-sky-700 sm:text-[11px]">
              After <span className="ml-1 font-semibold tracking-normal text-sky-800/70">· what changed</span>
            </p>
            <AutoFitStoryText text={story.after || "After story not available."} className="relative font-medium text-sky-950" />
          </section>
        </div>

        <div className="mt-3 flex items-center gap-3 border-t border-slate-700/80 px-1 pt-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-xs font-bold uppercase tracking-wide text-amber-300">
            {studentName
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{studentName}</p>
            {details && <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.12em] text-slate-400">{details}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function AutoFitStoryText({ text, className }: { text: string; className: string }) {
  const textRef = React.useRef<HTMLParagraphElement>(null);

  React.useLayoutEffect(() => {
    const element = textRef.current;
    if (!element) return;

    const fitText = () => {
      let fontSize = 14;
      element.style.fontSize = `${fontSize}px`;

      while (element.clientHeight > 0 && element.scrollHeight > element.clientHeight && fontSize > 10.5) {
        fontSize = Math.max(10.5, fontSize - 0.5);
        element.style.fontSize = `${fontSize}px`;
      }
    };

    fitText();
    const observer = new ResizeObserver(fitText);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  return (
    <p
      ref={textRef}
      className={`min-h-0 flex-1 overflow-hidden whitespace-pre-wrap break-words leading-[1.45] ${className}`}
      style={{ fontSize: "14px" }}
    >
      {text}
    </p>
  );
}

function StudentStoriesCarousel({ stories }: { stories: StudentStory[] }) {
  const [active, setActive] = React.useState(0);
  const [direction, setDirection] = React.useState(1);
  const [isHovered, setIsHovered] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const touchStartX = React.useRef<number | null>(null);
  const count = stories.length;
  const isPaused = isHovered || isFocused || isManuallyPaused;
  const activeStory = stories[active];

  const go = React.useCallback(
    (step: number) => {
      setDirection(step < 0 ? -1 : 1);
      setActive((current) => (count ? (current + step + count) % count : 0));
    },
    [count]
  );

  const goTo = (index: number) => {
    if (index === active) return;
    setDirection(index > active ? 1 : -1);
    setActive(index);
  };

  React.useEffect(() => {
    if (active >= count && count > 0) setActive(0);
  }, [active, count]);

  React.useEffect(() => {
    if (isPaused || reduceMotion || count < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) go(1);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [go, isPaused, reduceMotion, count]);

  return (
    <div
      className="relative mx-auto w-full max-w-[480px]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Student before and after stories"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(event) => {
        if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget as Node)) {
          setIsFocused(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") go(-1);
        if (event.key === "ArrowRight") go(1);
      }}
    >
      <div
        className="relative h-[528px] overflow-hidden px-1"
        style={{ perspective: "1200px" }}
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current === null) return;
          const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
          if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
          touchStartX.current = null;
        }}
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          {activeStory && (
            <motion.div
              key={activeStory.id}
              custom={direction}
              className="absolute inset-x-0 top-1 mx-auto h-[510px] w-full max-w-[460px]"
              initial="enter"
              animate="center"
              exit="exit"
              variants={{
                enter: (move: number) => ({ opacity: 0, x: move * 44 }),
                center: { opacity: 1, x: 0 },
                exit: (move: number) => ({ opacity: 0, x: move * -44 }),
              }}
              transition={reduceMotion ? { duration: 0.01 } : { duration: 0.24, ease: "easeOut" }}
              role="group"
              aria-roledescription="slide"
              aria-label={`Student story ${active + 1} of ${count}`}
            >
              <StudentStoryCard story={activeStory} index={active} total={count} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {count > 1 && (
        <div className="relative z-40 mt-1 flex h-10 items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => go(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-200 transition hover:border-amber-300 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            aria-label="Previous student story"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5" aria-label={`Story ${active + 1} of ${count}`}>
            {stories.map((story, index) => (
              <button
                key={story.id}
                type="button"
                onClick={() => goTo(index)}
                className={`h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
                  index === active ? "w-6 bg-amber-300" : "w-1.5 bg-slate-600 hover:bg-slate-400"
                }`}
                aria-label={`Go to student story ${index + 1}`}
                aria-current={index === active ? "true" : undefined}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => go(1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-200 transition hover:border-amber-300 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            aria-label="Next student story"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {!reduceMotion && (
            <button
              type="button"
              onClick={() => setIsManuallyPaused((paused) => !paused)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 text-slate-400 transition hover:border-slate-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              aria-label={isManuallyPaused ? "Play student story carousel" : "Pause student story carousel"}
            >
              {isManuallyPaused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        Showing student story {active + 1} of {count}.
      </p>
    </div>
  );
}

export default function FeaturesGridSection() {
  const { data, error, isLoading } = useSWR<StudentStoriesResponse>(
    "/api/testimonials/before-after",
    fetcher,
    { revalidateOnFocus: false }
  );

  const stories = data?.stories || [];
  const isStoryPending = typeof data === "undefined" && isLoading;
  const hasStoryPanel = isStoryPending || stories.length > 0 || Boolean(error);

  return (
    <section id="features" className="relative overflow-hidden py-20 theme-bg-dark">
      <div className="container relative z-10 mx-auto">
        <div className="mb-12 text-center">
          <h2 className="mb-4 text-4xl font-bold theme-text-light md:text-5xl">
            Why Choose ACHARYA?
          </h2>
          <p className="mx-auto max-w-2xl text-lg theme-text-muted">
            Discover the powerful capabilities that make our educational platform exceptional
          </p>
        </div>

        <div className={hasStoryPanel ? "grid items-center gap-8 lg:grid-cols-2 xl:gap-12" : ""}>
          <ParentTestimonialCoverflow
            className={hasStoryPanel ? "w-full min-w-0 lg:-top-6" : "mx-auto w-full max-w-2xl"}
          />

          {hasStoryPanel && (
            <div className="flex h-full items-center">
              {isStoryPending ? (
                <div className="mx-auto w-full max-w-[480px] animate-pulse">
                  <div className="h-[510px] rounded-[26px] border border-slate-700 bg-slate-800 p-4">
                    <div className="mb-4 h-8 w-40 rounded bg-slate-700" />
                    <div className="mb-2 h-[170px] rounded-2xl bg-amber-100/50" />
                    <div className="h-[170px] rounded-2xl bg-sky-200/40" />
                    <div className="mt-4 h-10 w-40 rounded bg-slate-700" />
                  </div>
                </div>
              ) : error ? (
                <div className="mx-auto flex min-h-48 w-full max-w-[430px] items-center justify-center rounded-3xl border border-slate-700 bg-slate-800/80 p-8 text-center text-sm text-slate-300">
                  {error instanceof Error
                    ? error.message
                    : "Student stories couldn't be loaded right now. Please try again."}
                </div>
              ) : stories.length > 0 ? (
                <StudentStoriesCarousel stories={stories} />
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
