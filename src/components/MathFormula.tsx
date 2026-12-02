"use client";

import React, { useState, useEffect } from "react";
import "katex/dist/katex.min.css";

interface MathFormulaProps {
  formula: string;
  displayMode?: boolean;
  className?: string;
}

// Module-level cache so KaTeX is only imported once across all formula instances
let katexInstance: any = null;

export function MathFormula({ formula, displayMode = true, className }: MathFormulaProps) {
  const sanitizedFormula = (formula || "")
    .replace(/\x0c/g, "\\f")
    .replace(/\x08/g, "\\b")
    .replace(/\r(?=[a-zA-Z])/g, "\\r")
    .replace(/\t(?=[a-zA-Z])/g, "\\t")
    .replace(/\\\\([a-zA-Z]+)/g, "\\$1");
  const [renderedHtml, setRenderedHtml] = useState<string | null>(() => {
    if (katexInstance) {
      try {
        return katexInstance.renderToString(sanitizedFormula, {
          displayMode,
          throwOnError: false,
        });
      } catch {
        return null;
      }
    }
    return null;
  });

  useEffect(() => {
    let isCancelled = false;

    if (!katexInstance) {
      import("katex").then((module) => {
        katexInstance = module.default || module;
        if (!isCancelled && katexInstance) {
          try {
            const html = katexInstance.renderToString(sanitizedFormula, {
              displayMode,
              throwOnError: false,
            });
            setRenderedHtml(html);
          } catch {
            setRenderedHtml(sanitizedFormula);
          }
        }
      }).catch(() => {
        if (!isCancelled) setRenderedHtml(sanitizedFormula);
      });
    } else {
      try {
        const html = katexInstance.renderToString(sanitizedFormula, {
          displayMode,
          throwOnError: false,
        });
        setRenderedHtml(html);
      } catch {
        setRenderedHtml(sanitizedFormula);
      }
    }

    return () => {
      isCancelled = true;
    };
  }, [sanitizedFormula, displayMode]);

  if (renderedHtml) {
    return (
      <div
        className={className}
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />
    );
  }

  // Graceful formula placeholder while KaTeX loads in background (< 50ms)
  return (
    <div className={`font-mono text-xs opacity-90 py-1 ${className || ""}`}>
      {formula}
    </div>
  );
}
