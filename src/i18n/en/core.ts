import { EN_TEMPLATES } from "@/core/messages";

/**
 * Messages the planner produces (route changes). The planner's own templates
 * supply the keys; the lines below reword them for the app.
 */
const core = {
  ...EN_TEMPLATES,
  "change.signalLow": "Shorter stations for now. {task} is next.",
  "change.rebalanced": "Stations reordered.",
  "change.finishEarly": "You finished early, so later stations move up.",
  "change.moreTime": "Later stations move back a little.",
  "change.history": "Hard work tends to go well for you around {at}, so {task} comes first.",
  "change.returned": "The remaining {min} of {task} continues at {at}.",
  "change.returnedLater": "The remaining {min} of {task} continues another day.",
  "change.rests": "{task} is off for tonight.",
  "change.deferred": "{task} ({min}) moved to another day.",
  "change.joins": "{task} ({min}) added at {at}.",
  "arrival.stays": "You still finish at {at}.",
  "arrival.ahead": "You finish at {at}, earlier than before.",
  "arrival.later": "You finish at {at}.",
} as const;

export default core;
