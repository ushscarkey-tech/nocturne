import type { ComponentType } from "react";
import type { SlideProps } from "../kit";
import Slip from "./1-Slip";
import Scope from "./2-Scope";
import Replan from "./3-Replan";
import Condition from "./4-Condition";
import Ride from "./5-Ride";

/**
 * The deck, in order: the trouble, then what Nocturne does about it, then the
 * night itself. The last slide (the way in) is the deck's own.
 */
export const SLIDES: ComponentType<SlideProps>[] = [Slip, Scope, Replan, Condition, Ride];
