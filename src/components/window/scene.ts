import type { CarriageId } from "@/core/types";
import type { Weather } from "./engine";

/** What the chosen carriage looks out on. */
const OUTSIDE: Record<CarriageId, Weather> = {
  quiet: { rain: 0.35, moon: 0.5, tunnel: 0 },
  rain: { rain: 1, moon: 0, tunnel: 0 },
  tunnel: { rain: 0, moon: 0, tunnel: 1 },
  moon: { rain: 0, moon: 1, tunnel: 0 },
};
const DEEP: Weather = { rain: 0, moon: 0, tunnel: 1 };

export const weatherOf = (carriage: CarriageId, inTunnel = false): Weather => (inTunnel ? DEEP : (OUTSIDE[carriage] ?? OUTSIDE.quiet));

/** At a platform nobody is in a tunnel yet. */
export const platformWeather = (carriage: CarriageId): Weather => (carriage === "tunnel" ? OUTSIDE.quiet : weatherOf(carriage));
