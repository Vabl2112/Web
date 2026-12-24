import { array, boolean, config, enum as oneOf, object, string } from "zod"

export type { infer as Checked, input as Entered } from "zod"

// By default zod tries whether it may build faster checks with `new Function`. The policy of our pages (`script-src` without `unsafe-eval`)
// forbids that, and Firefox reports every attempt as an error of the page.
config({ jitless: true })

/**
 * The parts of zod that the forms use, and nothing else: its own `z` holds the messages of errors in fifty languages, and with them the page
 * of signing in was 59 KB heavier (ADR 0055). A new kind of check is added here first. The types beside it: `Entered` is what the fields
 * hold, `Checked` what comes out of the checks.
 */
export const z = { array, boolean, enum: oneOf, object, string }
