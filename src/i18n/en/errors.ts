/** Error and not-found screens. */
const errors = {
  "errors.eyebrow": "Signal fault",
  "errors.title": "Something went wrong",
  "errors.body": "This screen stopped unexpectedly. Reloading usually brings it back.",
  "errors.reload": "Reload",
  "errors.backToTonight": "Back to tonight",
  "errors.code": "Error code {code}",
  "errors.notFoundEyebrow": "No such platform",
  "errors.notFoundTitle": "This page isn't on the line",
  "errors.notFoundBody": "The address may be mistyped, or the page has moved.",
} as const;

export default errors;
