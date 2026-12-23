import { z } from "zod"

// By default zod tries whether it may build faster checks with `new Function`. The policy of our pages (`script-src` without `unsafe-eval`)
// forbids that, and Firefox reports every attempt as an error of the page.
z.config({ jitless: true })

export { z }
