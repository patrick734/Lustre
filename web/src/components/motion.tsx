"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type HTMLMotionProps } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";

/** One easing curve for the whole site: quick start, long soft landing. No springs, no bounce. */
export const EASE = [0.22, 1, 0.36, 1] as const;

/** Fade in and rise 12px, once, when it scrolls into view. */
export function Reveal({ delay = 0, className, children, as = "div" }: { delay?: number; className?: string; children: React.ReactNode; as?: "div" | "section" | "li" }) {
  const M = as === "section" ? motion.section : as === "li" ? motion.li : motion.div;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

/** A grid or list whose children come in one after another (60ms apart, never a long wait). */
export function Stagger({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
    >
      {children}
    </motion.div>
  );
}

export const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/** Card with the hover treatment: scale 1.01, a little brighter, soft gold border glow (in CSS). */
export function HoverCard({ className = "", children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div
      variants={item}
      className={`card card-glow ${className}`}
      whileHover={{ scale: 1.01, filter: "brightness(1.06)" }}
      transition={{ duration: 0.3, ease: EASE }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Button that presses to 0.98. The gold shine sweep is CSS (.btn-gold). */
export function Press({ className = "", children, ...rest }: HTMLMotionProps<"button">) {
  return (
    <motion.button className={className} whileTap={{ scale: 0.98 }} transition={{ duration: 0.15, ease: EASE }} {...rest}>
      {children}
    </motion.button>
  );
}

/** Counts up to `value` when it first appears, then glides between later values. */
export function CountUp({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (n) => format(n));
  const target = Number.isFinite(value) ? value : 0;
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      mv.set(target);
      return;
    }
    const a = animate(mv, target, { duration: 1.1, ease: EASE });
    return () => a.stop();
  }, [inView, target, reduce, mv]);
  if (!Number.isFinite(value)) return <span className={className}>—</span>;
  return (
    <motion.span ref={ref} className={`num ${className ?? ""}`}>
      {text}
    </motion.span>
  );
}

/** Loading placeholder: a slow gold pulse, never a spinner. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <motion.span
      aria-hidden
      className={`block rounded-lg bg-gradient-to-r from-gold/10 via-gold/25 to-gold/10 ${className}`}
      animate={{ opacity: [0.35, 0.8, 0.35] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
    />
  );
}

/** Thin gold line that runs while something is pending. */
export function ProgressLine({ active, className = "" }: { active: boolean; className?: string }) {
  return (
    <div className={`relative h-[2px] overflow-hidden rounded-full ${active ? "bg-gold/10" : ""} ${className}`} aria-hidden>
      {active && (
        <motion.div
          className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent"
          initial={{ x: "-100%" }}
          animate={{ x: "300%" }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
    </div>
  );
}

/** Page entrance: soft fade with a slight slide. */
export function PageFade({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
      {children}
    </motion.div>
  );
}

/** Background: a few specks of gold drifting very slowly, plus faint light from above. Opacity 0.03–0.06. */
export function Ambient() {
  const reduce = useReducedMotion();
  const dots = useMemo(() => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 22 }, () => ({
      left: r() * 100,
      top: r() * 100,
      size: 1.5 + r() * 2.5,
      dx: (r() - 0.5) * 60,
      dy: -20 - r() * 60,
      dur: 22 + r() * 26,
      op: 0.03 + r() * 0.03,
    }));
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 h-[70vh] opacity-[0.05]"
        style={{ background: "conic-gradient(from 180deg at 50% -10%, transparent 40%, #e6b84f 47%, transparent 50%, #e6b84f 53%, transparent 60%)" }}
      />
      {dots.map((d, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-gold-2"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, opacity: d.op }}
          animate={reduce ? undefined : { x: [0, d.dx, 0], y: [0, d.dy, 0] }}
          transition={{ duration: d.dur, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
