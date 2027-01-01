"use client";

import { create } from "zustand";

/** What the one window of the ride shows, set by whichever stretch of the night is on. */
export const useGlass = create<{ big: string; small: string; dim: number }>(() => ({ big: "", small: "", dim: 0 }));
