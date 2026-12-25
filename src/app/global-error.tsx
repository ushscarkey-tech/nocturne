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
      <body style={{ background: "#0f1f1a", color: "#f4f3ec", margin: 0 }}>
        <title>{`${t("errors.title")} · Nocturne`}</title>
        <main
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center"
          style={{ fontFamily: "'Pretendard Variable', system-ui, -apple-system, 'Segoe UI', sans-serif" }}
        >
          <h1 style={{ fontSize: "1.875rem", fontWeight: 700, margin: 0 }}>{t("errors.title")}</h1>
          <p className="mt-4 max-w-sm leading-relaxed" style={{ color: "#d5d9d1" }}>
            {t("errors.body")}
          </p>
          {error.digest && (
            <p className="mt-3 text-sm" style={{ color: "#aebdb4" }}>
              {t("errors.code", { code: error.digest })}
            </p>
          )}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 rounded-lg px-5 font-semibold"
              style={{ background: "#f3c44c", color: "#081310", border: "none", cursor: "pointer" }}
            >
              {t("errors.reload")}
            </button>
            <a
              href={`${BASE}/tonight/`}
              className="inline-flex min-h-11 items-center rounded-lg px-5 font-semibold"
              style={{ background: "#26453c", color: "#f4f3ec", textDecoration: "none" }}
            >
              {t("errors.backToTonight")}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
