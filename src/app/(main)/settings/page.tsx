"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useGlossary } from "@/components/help/Glossary";
import { CarriagePicker } from "@/components/rail/CarriagePicker";
import { Plate } from "@/components/rail/Plate";
import { StationHeader } from "@/components/rail/StationHeader";
import { Button } from "@/components/ui/Button";
import { Chip, Toggle } from "@/components/ui/controls";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { backupFileName, downloadText, exportBackup, parseBackup, pickTextFile } from "@/data/backup";
import { describeSaveError } from "@/data/errors";
import { LOCALES, rememberLocale, useI18n, type MessageKey } from "@/i18n";
import { install, useInstallState } from "@/lib/install";
import { notificationsEnabled, notificationsSupported, requestNotifications } from "@/lib/notify";
import { loadSampleData, updateProfile } from "@/state/actions";
import { MCP_URL, isCloudConfigured, resetDemo, restoreBackup, signOut } from "@/state/session";
import { useData, useStore } from "@/state/store";

const never = () => () => {};

/** Who is travelling, and how they like it. */
export default function AccountPage() {
  const data = useData();
  const { t } = useI18n();
  const mode = useStore((s) => s.mode);
  const router = useRouter();
  const [confirm, setConfirm] = useState<null | "reset" | "sample">(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notifyOn, setNotifyOn] = useState(false);
  const supported = useSyncExternalStore(never, notificationsSupported, () => false);
  const granted = useSyncExternalStore(never, notificationsEnabled, () => false);
  const p = data.profile;
  const cloud = mode === "cloud";
  const failed = (e: unknown) => setActionError(t("settings.actionFailed", { error: describeSaveError(e, p.locale) }));

  return (
    <div>
      <StationHeader at={4} />

      <div className="lg:grid lg:grid-cols-[23rem_minmax(0,1fr)] lg:items-start lg:gap-x-20">
        <div className="lg:sticky lg:top-28">
          <Pass />
          <div className="mt-5 flex items-center justify-between gap-4">
            <span className="text-[0.9375rem] text-mist">{t(cloud ? "rail.synced" : "rail.onDevice")}</span>
            {cloud ? (
              <Button
                variant="ghost"
                size="sm"
                className="!px-0"
                onClick={async () => {
                  try {
                    await signOut();
                    router.replace("/login");
                  } catch (e) {
                    failed(e);
                  }
                }}
              >
                {t("rail.signOut")}
              </Button>
            ) : (
              isCloudConfigured && (
                <Button variant="primary" size="sm" onClick={() => router.push("/login")}>
                  {t("auth.signIn")}
                </Button>
              )
            )}
          </div>
          {actionError && (
            <p role="alert" className="mt-3 text-[0.9375rem] text-signal">
              {actionError}
            </p>
          )}
        </div>

        <div className="mt-12 space-y-12 lg:mt-0">
          <section>
            <Plate>{t("rail.cab.driving")}</Plate>
            <div className="divide-y divide-rule-soft">
              <Row href="/service">{t("settings.serviceTime")}</Row>
              <Toggle checked={p.shortStops} onChange={(v) => updateProfile({ shortStops: v })} label={t("settings.shortStops")} />
              <Toggle checked={p.learnFromSessions} onChange={(v) => updateProfile({ learnFromSessions: v })} label={t("settings.learn")} />
              {p.learnFromSessions && (
                <>
                  <Toggle checked={p.autoAdjustEstimates} onChange={(v) => updateProfile({ autoAdjustEstimates: v })} label={t("settings.adjust")} />
                  <Toggle checked={p.useFocusHistory} onChange={(v) => updateProfile({ useFocusHistory: v })} label={t("settings.focusHistory")} />
                </>
              )}
              {supported && (
                <Toggle
                  checked={granted || notifyOn}
                  onChange={async (v) => {
                    if (v) setNotifyOn(await requestNotifications());
                  }}
                  label={t("settings.reminders")}
                  description={granted ? t("settings.remindersOn") : undefined}
                />
              )}
            </div>
          </section>

          <section>
            <Plate>{t("rail.cab.view")}</Plate>
            <div className="pb-3 pt-5">
              <CarriagePicker value={p.preferredCarriage} onChange={(c) => updateProfile({ preferredCarriage: c })} />
            </div>
            <div className="divide-y divide-rule-soft">
              <Toggle checked={p.autoTunnel} onChange={(v) => updateProfile({ autoTunnel: v })} label={t("settings.autoTunnel")} />
              <Toggle checked={p.skyMode === "journey"} onChange={(v) => updateProfile({ skyMode: v ? "journey" : "local" })} label={t("settings.skyJourney")} />
            </div>
          </section>

          <section>
            <Plate>{t("rail.cab.language")}</Plate>
            <div className="flex flex-wrap gap-2 pt-5" role="group" aria-label={t("settings.language")}>
              {LOCALES.map((l) => (
                <Chip
                  key={l.id}
                  active={p.locale === l.id}
                  onClick={() => {
                    rememberLocale(l.id);
                    updateProfile({ locale: l.id });
                  }}
                >
                  <span lang={l.id}>{l.name}</span>
                </Chip>
              ))}
            </div>
          </section>

          <section>
            <Plate>{t("rail.cab.data")}</Plate>
            <div className="divide-y divide-rule-soft">
              <BackupData onError={setActionError} />
              <InstallApp />
              {cloud && MCP_URL && <ClaudeConnector />}
              <Row href="/intro">{t("settings.guide")}</Row>
              <Row onClick={() => useGlossary.getState().show()}>{t("scene.glossary")}</Row>
              {cloud ? <Row onClick={() => setConfirm("sample")}>{t("settings.loadSample")}</Row> : <Row danger onClick={() => setConfirm("reset")}>{t("settings.resetDemo")}</Row>}
            </div>
          </section>
        </div>
      </div>

      <Confirm
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={t(confirm === "sample" ? "settings.confirmSample" : "settings.confirmReset")}
        body={t(confirm === "sample" ? "settings.sampleBody" : "settings.resetBody")}
        action={t(confirm === "sample" ? "settings.replace" : "settings.resetDemo")}
        onConfirm={async () => {
          const which = confirm;
          setConfirm(null);
          setActionError(null);
          try {
            if (which === "reset") await resetDemo();
            else await loadSampleData();
            router.push("/tonight");
          } catch (e) {
            // Nothing was replaced: the store only shows new data once it is saved.
            failed(e);
          }
        }}
      />
    </div>
  );
}

/** The season pass: the name on it, and the time ridden so far. */
function Pass() {
  const data = useData();
  const { t, fmt } = useI18n();
  const [name, setName] = useState(data.profile.name);
  const ridden = data.sessions.reduce((a, s) => a + (s.status === "done" || s.status === "partial" ? s.completedMinutes : 0), 0);
  return (
    <div className="stock animate-[deal_800ms_var(--ease-glide)_both] rounded-[4px] px-6 pb-6 pt-5 text-ink drop-shadow-[0_22px_22px_rgba(0,0,0,0.6)]">
      <div className="flex items-baseline justify-between text-[0.9375rem]">
        <span>{t("rail.pass")}</span>
        <span className="font-sign text-[0.75rem] tracking-[0.3em]">NOCTURNE</span>
      </div>
      <input
        aria-label={t("settings.name")}
        placeholder={t("settings.name")}
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const next = name.trim();
          if (!next) setName(data.profile.name);
          else if (next !== data.profile.name) updateProfile({ name: next });
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="mt-9 h-11 w-full border-b border-transparent bg-transparent text-[1.75rem] font-light leading-none text-ink transition-colors hover:border-ink/25 placeholder:text-ink/45 focus:border-ink/60 focus:outline-none"
      />
      <div className="mt-5 flex items-end justify-between border-t border-ink/20 pt-4">
        <span className="text-[0.9375rem] text-ink/75">{t("rail.distance")}</span>
        <span className="text-[1.375rem] font-light leading-none">{fmt.duration(ridden)}</span>
      </div>
    </div>
  );
}

function Row({ href, onClick, danger, children }: { href?: string; onClick?: () => void; danger?: boolean; children: ReactNode }) {
  const cls = `group flex min-h-[3.75rem] w-full items-center justify-between gap-4 text-left text-base transition-colors ${danger ? "text-signal" : "hover:text-lamp"}`;
  const body = (
    <>
      <span>{children}</span>
      {!danger && <Icon name="chevron" size={18} className="shrink-0 text-mist transition-transform duration-300 group-hover:translate-x-1" />}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

function Confirm({ open, onClose, title, body, action, busy, onConfirm }: { open: boolean; onClose: () => void; title: string; body: string; action: string; busy?: boolean; onConfirm: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="leading-relaxed text-paper-dim">
        {body} {t("settings.cantUndo")}
      </p>
      <div className="mt-8 flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" disabled={busy} onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Sheet>
  );
}

/** Everything as a file, or back from one (the only way back for data kept in this browser). */
function BackupData({ onError }: { onError: (message: string | null) => void }) {
  const data = useData();
  const { t } = useI18n();
  const [pending, setPending] = useState<{ text: string; tasks: number } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-[3.75rem] items-center justify-between gap-4">
      <span>{t("settings.backup")}</span>
      <span className="flex gap-5">
        <Button variant="ghost" size="sm" className="!px-0" onClick={() => downloadText(backupFileName(), exportBackup(data))}>
          {t("settings.export")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="!px-0"
          onClick={async () => {
            onError(null);
            const text = await pickTextFile();
            if (text === null) return;
            const parsed = parseBackup(text);
            if (!parsed) onError(t("settings.importFailed"));
            else setPending({ text, tasks: parsed.tasks.filter((x) => x.status !== "archived").length });
          }}
        >
          {t("settings.import")}
        </Button>
      </span>
      <Confirm
        open={pending !== null}
        onClose={() => setPending(null)}
        title={t("settings.confirmImport")}
        body={t("settings.importBody", { tasks: pending?.tasks ?? 0 })}
        action={t("settings.replace")}
        busy={busy}
        onConfirm={async () => {
          if (!pending) return;
          setBusy(true);
          try {
            await restoreBackup(pending.text);
            useStore.getState().notify({ headline: t("settings.imported"), lines: [], tone: "info" });
          } catch (e) {
            onError(t("settings.actionFailed", { error: describeSaveError(e, data.profile.locale) }));
          } finally {
            setBusy(false);
            setPending(null);
          }
        }}
      />
    </div>
  );
}

/** On the home screen or Dock: the browser's own prompt where there is one, the steps where there isn't. */
function InstallApp() {
  const { t } = useI18n();
  const state = useInstallState();
  const [open, setOpen] = useState(false);
  if (!state || state === "installed") return null;
  const how: Record<Exclude<typeof state, "prompt">, MessageKey> = { ios: "settings.installIos", "mac-safari": "settings.installMacSafari", manual: "settings.installOther" };
  return (
    <>
      <Row onClick={() => (state === "prompt" ? void install() : setOpen(true))}>{t("settings.install")}</Row>
      {state !== "prompt" && (
        <Sheet open={open} onClose={() => setOpen(false)} title={t("settings.install")}>
          <p className="leading-relaxed text-paper-dim">{t(how[state])}</p>
        </Sheet>
      )}
    </>
  );
}

/** The address to paste into Claude's custom connector. */
function ClaudeConnector() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const url = `${MCP_URL}/mcp`;
  return (
    <>
      <Row onClick={() => setOpen(true)}>{t("settings.claude")}</Row>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("settings.claude")}>
        <p className="leading-relaxed text-paper-dim">{t("settings.claudeBody")}</p>
        <div className="mt-5 flex items-center gap-4 border-y border-rule py-2">
          <code className="min-w-0 flex-1 truncate tabular text-[0.9375rem]">{url}</code>
          <Button
            variant="ghost"
            size="sm"
            className="!px-0"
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
      </Sheet>
    </>
  );
}
