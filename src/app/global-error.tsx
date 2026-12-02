"use client";

import { useEffect } from "react";
import { useI18n } from "@/i18n";
import "./globals.css";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * The root layout itself failed, so this renders its own document: no app
 * fonts or shell, just the night colours and a way back.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t, locale } = useI18n();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang={locale} className="antialiased">
      <body style={{ background: "#080c14", color: "#efe6d3", margin: 0 }}>
        <title>{`${t("errors.title")} · Nocturne`}</title>
        <main
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center"
          style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: "#c98a7a" }} aria-hidden />
          <p className="mt-6 font-mono text-[0.6875rem] uppercase tracking-[0.3em]" style={{ color: "#dcae6a" }}>
            {t("errors.eyebrow")}
          </p>
          <h1 className="mt-3 text-4xl leading-tight" style={{ fontFamily: "Georgia, 'Iowan Old Style', serif", color: "#efe6d3" }}>
            {t("errors.title")}
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed" style={{ color: "#8f978f" }}>
            {t("errors.body")}
          </p>
          {error.digest && (
            <p className="mt-3 font-mono text-[0.6875rem]" style={{ color: "#5b645e" }}>
              {t("errors.code", { code: error.digest })}
            </p>
          )}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 rounded-[3px] px-5 text-sm font-medium"
              style={{ background: "#efe6d3", color: "#080c14", border: "none", cursor: "pointer" }}
            >
              {t("errors.reload")}
            </button>
            <a
              href={`${BASE}/tonight/`}
              className="inline-flex min-h-11 items-center rounded-[3px] px-5 text-sm font-medium"
              style={{ border: "1px solid #222d38", color: "#efe6d3", textDecoration: "none" }}
            >
              {t("errors.backToTonight")}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
