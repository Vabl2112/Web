import { cookies } from "next/headers"
import { NotFoundScreen } from "@/components/not-found-screen"
import { SESSION_MARKER_COOKIE } from "@/proxy"

/** An unknown address, or a showcase or listing that the public cannot see: the footer of a signed-in person has no sign-in links. */
export default async function NotFound() {
  const signedIn = Boolean((await cookies()).get(SESSION_MARKER_COOKIE)?.value)
  return <NotFoundScreen signedIn={signedIn} />
}
