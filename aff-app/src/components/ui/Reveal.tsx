"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Apparition des cartes (DESIGN.md §7) : opacité 0→1, y 8→0, 200 ms ease-out. */
export function Reveal({
  children,
  index = 0,
  className,
}: {
  children: ReactNode;
  /** Position dans la liste : décalage de 40 ms par élément. */
  index?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.2, delay: index * 0.04, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
