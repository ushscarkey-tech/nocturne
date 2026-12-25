"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import type { CarriageId } from "@/core/types";
import { Button } from "@/components/ui/Button";
import { Field, Toggle } from "@/components/ui/controls";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useGlossary } from "@/components/help/Glossary";
import { LOCALES, rememberLocale, useI18n, type MessageKey } from "@/i18n";
import { install, useInstallState } from "@/lib/install";
import {
  notificationsEnabled,
  notificationsSupported,
  requestNotifications,
} from "@/lib/notify";
import { backupFileName, downloadText, exportBackup, parseBackup, pickTextFile } from "@/data/backup";
import { describeSaveError } from "@/data/errors";
import { loadSampleData, updateProfile } from "@/state/actions";
import {
  MCP_URL,
  isCloudConfigured,
  resetDemo,
  restoreBackup,
  signOut,
} from "@/state/session";
import { useData, useStore } from "@/state/store";

const CARRIAGES: CarriageId[] = ["quiet", "rain", "tunnel", "moon"];

export default function SettingsPage() {
  const data = useData();
  const { t } = useI18n();
  const mode = useStore((s) => s.mode);
  const router = useRouter();
  const [name, setName] = useState(data.profile.name);
  const [confirm, setConfirm] = useState<null | "reset" | "sample">(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notifyOn, setNotifyOn] = useState(false);
  const supported = useSyncExternalStore(
    () => () => {},
    () => notificationsSupported(),
    () => false,
  );
  const granted = useSyncExternalStore(
    () => () => {},
    () => notificationsEnabled(),
    () => false,
  );
  const p = data.profile;

  return (
    <div>
      <header>
        <h1 className="font-display text-3xl">
          {t("settings.title")}
        </h1>
      </header>

      {/* Wide screens: preferences at left; learning, account and connections at right. */}
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12">
        <section className="mt-8 space-y-8">
          <Field label={t("settings.name")}>
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() =>
                name.trim() &&
                name !== p.name &&
                updateProfile({ name: name.trim() })
              }
            />
          </Field>

          <div>
            <p className="text-lg font-bold">{t("settings.language")}</p>
            <div
              className="mt-3 grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={t("settings.language")}
            >
              {LOCALES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={p.locale === l.id}
                  lang={l.id}
                  onClick={() => {
                    rememberLocale(l.id);
                    updateProfile({ locale: l.id });
                  }}
                  className={`min-h-11 rounded-lg border px-4 text-left text-[0.9375rem] transition-colors ${
                    p.locale === l.id
                      ? "border-transparent bg-paper font-semibold text-night-950"
                      : "border-transparent bg-night-800 text-paper-dim hover:bg-night-700"
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-lg font-bold">{t("settings.carriage")}</p>
            <div
              className="mt-3 grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={t("settings.carriage")}
            >
              {CARRIAGES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={p.preferredCarriage === c}
                  onClick={() => updateProfile({ preferredCarriage: c })}
                  className={`min-h-11 rounded-lg border px-4 text-left text-[0.9375rem] transition-colors ${
                    p.preferredCarriage === c
                      ? "border-transparent bg-paper font-semibold text-night-950"
                      : "border-transparent bg-night-800 text-paper-dim hover:bg-night-700"
                  }`}
                >
                  {t(`settings.carriage.${c}` as MessageKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-rule-soft">
            <Toggle
              checked={p.shortStops}
              onChange={(v) => updateProfile({ shortStops: v })}
              label={t("settings.shortStops")}
              description={t("settings.shortStopsHint")}
            />
            <Toggle
              checked={p.autoTunnel}
              onChange={(v) => updateProfile({ autoTunnel: v })}
              label={t("settings.autoTunnel")}
              description={t("settings.autoTunnelHint")}
            />
            <Toggle
              checked={p.skyMode === "journey"}
              onChange={(v) => updateProfile({ skyMode: v ? "journey" : "local" })}
              label={t("settings.skyJourney")}
              description={t("settings.skyJourneyHint")}
            />
            {supported && (
              <Toggle
                checked={granted || notifyOn}
                onChange={async (v) => {
                  if (v) setNotifyOn(await requestNotifications());
                }}
                label={t("settings.reminders")}
                description={
                  granted
                    ? t("settings.remindersOn")
                    : t("settings.remindersHint")
                }
              />
            )}
          </div>
          <Link
            href="/service"
            className="flex min-h-11 items-center justify-between text-[0.9375rem] text-paper-dim hover:text-paper"
          >
            {t("settings.serviceTime")} <Icon name="chevron" size={16} />
          </Link>
        </section>

        <div>
          <section className="mt-10 lg:mt-12" aria-labelledby="personal-title">
            <h2 id="personal-title" className="text-lg font-bold">
              {t("settings.personal")}
            </h2>
            <div className="mt-3 divide-y divide-rule-soft">
              <Toggle
                checked={p.learnFromSessions}
                onChange={(v) => updateProfile({ learnFromSessions: v })}
                label={t("settings.learn")}
                description={t("settings.learnHint")}
              />
              <div
                className={
                  p.learnFromSessions ? "" : "pointer-events-none opacity-40"
                }
                aria-disabled={!p.learnFromSessions}
              >
                <Toggle
                  checked={p.autoAdjustEstimates && p.learnFromSessions}
                  onChange={(v) => updateProfile({ autoAdjustEstimates: v })}
                  label={t("settings.adjust")}
                />
              </div>
              <div
                className={
                  p.learnFromSessions ? "" : "pointer-events-none opacity-40"
                }
                aria-disabled={!p.learnFromSessions}
              >
                <Toggle
                  checked={p.useFocusHistory && p.learnFromSessions}
                  onChange={(v) => updateProfile({ useFocusHistory: v })}
                  label={t("settings.focusHistory")}
                />
              </div>
            </div>
          </section>

          <section className="mt-10" aria-labelledby="account-title">
            <h2 id="account-title" className="text-lg font-bold">
              {mode === "cloud" ? t("settings.account") : t("settings.demo")}
            </h2>
            <p className="mt-2 text-[0.9375rem] text-mist">
              {mode === "cloud"
                ? t("settings.cloudNote")
                : isCloudConfigured
                  ? t("settings.syncPitch")
                  : t("settings.demoNote")}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {mode === "cloud" ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setConfirm("sample")}
                  >
                    {t("settings.loadSample")}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await signOut();
                        router.replace("/login");
                      } catch (e) {
                        setActionError(
                          t("settings.actionFailed", {
                            error: describeSaveError(e, p.locale),
                          }),
                        );
                      }
                    }}
                  >
                    {t("settings.signOut")}
                  </Button>
                </>
              ) : (
                <>
                  {isCloudConfigured && (
                    <Button
                      variant="primary"
                      onClick={() => router.push("/login")}
                    >
                      {t("settings.signInCta")}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => setConfirm("reset")}
                  >
                    {t("settings.resetDemo")}
                  </Button>
                </>
              )}
            </div>
            {actionError && (
              <p role="alert" className="mt-3 text-[0.9375rem] text-signal">
                {actionError}
              </p>
            )}
            <BackupData />
            <InstallApp />
            {mode === "cloud" && MCP_URL && <ClaudeConnector />}
            <button
              type="button"
              onClick={() => router.push("/intro")}
              className="mt-6 min-h-11 text-[0.9375rem] text-mist underline decoration-rule underline-offset-4 hover:text-paper"
            >
              {t("settings.guide")}
            </button>
            <button
              type="button"
              onClick={() => useGlossary.getState().show()}
              className="ml-6 mt-6 min-h-11 text-[0.9375rem] text-mist underline decoration-rule underline-offset-4 hover:text-paper"
            >
              {t("scene.glossary")}
            </button>
          </section>
        </div>
      </div>

      <Sheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={
          confirm === "reset"
            ? t("settings.confirmReset")
            : t("settings.confirmSample")
        }
        note={t("settings.cantUndo")}
      >
        <p className="text-[0.9375rem] leading-relaxed text-mist">
          {confirm === "reset"
            ? t("settings.resetBody")
            : t("settings.sampleBody")}
        </p>
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              const which = confirm;
              setConfirm(null);
              setActionError(null);
              try {
                if (which === "reset") await resetDemo();
                else await loadSampleData();
                router.push("/tonight");
              } catch (e) {
                // Nothing was replaced: the store only shows new data once it is saved.
                setActionError(
                  t("settings.actionFailed", {
                    error: describeSaveError(e, p.locale),
                  }),
                );
              }
            }}
          >
            {confirm === "reset"
              ? t("settings.resetDemo")
              : t("settings.replace")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

/** Download everything as a file, or restore from one (the only way back for data kept in this browser). */
function BackupData() {
  const data = useData();
  const { t } = useI18n();
  const [pending, setPending] = useState<{ text: string; tasks: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="mt-8 rounded-xl bg-night-850 p-4">
      <p className="text-lg font-bold">{t("settings.backup")}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-mist">
        {t("settings.backupBody")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadText(backupFileName(), exportBackup(data))}
        >
          {t("settings.export")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            setError(null);
            const text = await pickTextFile();
            if (text === null) return;
            const parsed = parseBackup(text);
            if (!parsed) setError(t("settings.importFailed"));
            else setPending({ text, tasks: parsed.tasks.filter((x) => x.status !== "archived").length });
          }}
        >
          {t("settings.import")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[0.9375rem] text-signal">
          {error}
        </p>
      )}
      <Sheet
        open={pending !== null}
        onClose={() => setPending(null)}
        title={t("settings.confirmImport")}
        note={t("settings.cantUndo")}
      >
        <p className="text-[0.9375rem] leading-relaxed text-mist">
          {t("settings.importBody", { tasks: pending?.tasks ?? 0 })}
        </p>
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setPending(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              if (!pending) return;
              setBusy(true);
              try {
                await restoreBackup(pending.text);
                useStore.getState().notify({
                  headline: t("settings.imported"),
                  lines: [],
                  tone: "info",
                });
              } catch (e) {
                setError(
                  t("settings.actionFailed", {
                    error: describeSaveError(e, data.profile.locale),
                  }),
                );
              } finally {
                setBusy(false);
                setPending(null);
              }
            }}
          >
            {t("settings.replace")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

/** Put Nocturne on the home screen or Dock: the browser's own prompt where there is one, the steps where there isn't. */
function InstallApp() {
  const { t } = useI18n();
  const state = useInstallState();
  if (!state) return null;
  const how: Record<Exclude<typeof state, "prompt">, MessageKey> = {
    installed: "settings.installed",
    ios: "settings.installIos",
    "mac-safari": "settings.installMacSafari",
    manual: "settings.installOther",
  };
  return (
    <div className="mt-8 rounded-xl bg-night-850 p-4">
      <p className="text-lg font-bold">{t("settings.install")}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-mist">
        {t("settings.installBody")}
      </p>
      {state === "prompt" ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => void install()}
        >
          {t("settings.installButton")}
        </Button>
      ) : (
        <p
          className={`mt-3 text-[0.9375rem] leading-relaxed ${state === "installed" ? "text-lamp/90" : "text-paper-dim"}`}
        >
          {t(how[state])}
        </p>
      )}
    </div>
  );
}

/** The address to paste into Claude's custom connector. */
function ClaudeConnector() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const url = `${MCP_URL}/mcp`;
  return (
    <div className="mt-8 rounded-xl bg-night-850 p-4">
      <p className="text-lg font-bold">{t("settings.claude")}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-mist">
        {t("settings.claudeBody")}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-night-850 px-3 py-2 tabular text-sm text-paper-dim">
          {url}
        </code>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            });
          }}
        >
          {copied ? t("settings.copied") : t("settings.copy")}
        </Button>
      </div>
    </div>
  );
}
