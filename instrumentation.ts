import type { Instrumentation } from "next"
import { baseUrl } from "@/lib/api/client"
import { clientErrorOf, sendClientError } from "@/lib/client-errors"

/**
 * An error of the web server while it drew a page (ADR 0055). It stays in the log of this server as before, and the backend hears of it as
 * well, since that is where the alert of the team comes from. "Not found" and a redirect are no errors and do not come here.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NODE_ENV !== "production") return
  await sendClientError(clientErrorOf("SERVER", error, request.path), baseUrl())
}
