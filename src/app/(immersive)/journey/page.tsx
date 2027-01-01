"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PresetId } from "@/audio/engine";
import { sfx } from "@/audio/sfx";
import { ambience, soundWanted, useAmbienceState, useScenePreset } from "@/audio/useAmbience";
import { CARRIAGE_AMBIENCE, journeyFor } from "@/core/journey";
import { activeSession, routeOf } from "@/core/sessions";
import { serviceDate } from "@/core/time";
import type { JourneyPhase } from "@/core/types";
import { Cabin } from "@/components/journey/Cabin";
import { FinalStation } from "@/components/journey/FinalStation";
import { ServicePaused, StationStop } from "@/components/journey/Platform";
import { SignalChange } from "@/components/journey/SignalChange";
import { useGlass } from "@/components/journey/useRide";
import { pane, setSkySpan } from "@/components/window/engine";
import { platformWeather, weatherOf } from "@/components/window/scene";
import { TrainWindow } from "@/components/window/TrainWindow";
import { useNow } from "@/lib/hooks";
import { useData } from "@/state/store";

type TunnelStage = "off" | "rumble" | "deep";

/**
 * The night, from one seat. The window stays; the train runs, brakes into
 * platforms and pulls out again behind it, in step with the session.
 */
export default function JourneyPage() {
  const data = useData();
  const now = useNow(1000);
  const router = useRouter();
  const today = serviceDate(now);
  const journey = journeyFor(data, today);
  const active = activeSession(data.sessions);
  const [tunnel, setTunnel] = useState(false);
  const [stage, setStage] = useState<TunnelStage>("off");
  const { enabled: soundOn } = useAmbienceState();
  const glass = useGlass();

  const started = !!journey?.startedAt;
  const phase: JourneyPhase = started ? journey!.phase : "boarding";
  const carriage = journey?.selectedCarriage ?? data.profile.preferredCarriage;
  const moving = phase === "cabin" && !!active?.resumedAt;
  const inTunnel = moving && tunnel;
  const halted = phase === "stop" || phase === "paused" || phase === "final" || (phase === "cabin" && !active);

  // Nobody boards from here: tickets are punched at the seat on the home screen.
  useEffect(() => {
    if (!started) router.replace("/tonight");
  }, [started, router]);

  // The train keeps time with the session.
  useEffect(() => {
    if (moving) pane.run();
    else if (halted) pane.arrive();
    else pane.hold();
  }, [moving, halted]);

  // Dusk to dawn over the night's ride, for those who chose that sky.
  const route = routeOf(data.sessions, today);
  const begins = journey?.startedAt ?? null;
  const ends = route.length ? route[route.length - 1].plannedEnd : null;
  const span = data.profile.skyMode === "journey" && begins && ends ? Math.min(1, Math.max(0, (now.getTime() - Date.parse(begins)) / Math.max(1, Date.parse(ends) - Date.parse(begins)))) : null;
  useEffect(() => {
    setSkySpan(span);
    return () => setSkySpan(null);
  }, [span]);

  // How we got here, so arrivals and departures can be staged.
  const [seen, setSeen] = useState<{ phase: JourneyPhase; arrival: { kind: JourneyPhase; at: number } | null; departure: number }>({ phase, arrival: null, departure: 0 });
  if (seen.phase !== phase) {
    const arrived = seen.phase === "cabin" && (phase === "stop" || phase === "final" || phase === "paused");
    const leaving = (seen.phase === "stop" || seen.phase === "paused") && phase === "cabin";
    setSeen({
      phase,
      arrival: arrived ? { kind: phase, at: now.getTime() } : seen.arrival,
      departure: leaving ? seen.departure + 1 : seen.departure,
    });
  }
  const arriving = !!seen.arrival && seen.arrival.kind === phase && now.getTime() - seen.arrival.at < 8000;

  // Braking, then the platform chime.
  const arrivalAt = seen.arrival?.at;
  useEffect(() => {
    if (!arrivalAt) return;
    sfx.play("brake", { volume: 0.9 });
    const chime = setTimeout(() => sfx.play("arrival", { volume: 0.75 }), 2700);
    return () => clearTimeout(chime);
  }, [arrivalAt]);

  // Leaving a station: doors, then a short melody.
  useEffect(() => {
    if (!seen.departure) return;
    sfx.play("doorLock", { volume: 0.8 });
    const melody = setTimeout(() => sfx.play("departure", { volume: 0.55 }), 800);
    return () => clearTimeout(melody);
  }, [seen.departure]);

  // The tunnel's sound deepens in two steps.
  useEffect(() => {
    if (!inTunnel) {
      const off = setTimeout(() => setStage("off"), 0);
      return () => clearTimeout(off);
    }
    const a = setTimeout(() => setStage("rumble"), 0);
    const b = setTimeout(() => setStage("deep"), 7000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [inTunnel]);

  const platformPreset: PresetId = carriage === "rain" ? "platform-rain" : "platform";
  const preset: PresetId = phase === "boarding" || halted ? platformPreset : stage === "deep" ? "tunnel" : stage === "rumble" ? "rumble" : CARRIAGE_AMBIENCE[carriage];
  useScenePreset(preset, stage === "deep" ? 9 : 6);

  const weather = useMemo(() => (halted ? platformWeather(carriage) : weatherOf(carriage, inTunnel)), [carriage, inTunnel, halted]);
  if (!journey || !started) return null;

  return (
    <div
      onPointerDown={() => {
        // Browsers need a gesture to resume audio after a reload: the first tap does it.
        void sfx.unlock();
        if (!soundOn && soundWanted()) void ambience.enable(preset);
      }}
    >
      <TrainWindow className="fixed inset-0" words={glass} weather={weather} dim={glass.dim} label={`${glass.big} ${glass.small}`}>
        {phase === "cabin" && active ? (
          <Cabin data={data} journey={journey} active={active} now={now} tunnel={inTunnel} onTunnel={setTunnel} />
        ) : phase === "paused" ? (
          <ServicePaused data={data} journey={journey} now={now} />
        ) : phase === "final" ? (
          <FinalStation data={data} journey={journey} now={now} arriving={arriving} />
        ) : (
          <StationStop data={data} journey={journey} now={now} arriving={arriving} />
        )}
      </TrainWindow>
      <SignalChange />
    </div>
  );
}
