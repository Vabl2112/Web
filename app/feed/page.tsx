import type { Metadata } from "next"
import { FeedScreen } from "@/components/feed/feed"

export const metadata: Metadata = { title: "Лента — EGG", robots: { index: false } }

/** The feed of a signed-in person (ADR 0025); the router sends a guest to the login page and back here. */
export default function FeedPage() {
  return <FeedScreen />
}
