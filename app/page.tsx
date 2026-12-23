import type { Metadata } from "next"
import { HomePage } from "@/components/home-page"

// The page reads the catalog on every request; it must not be built once without the backend.
export const dynamic = "force-dynamic"

// The title, the words and the preview are the ones of the site (`app/layout.tsx`).
export const metadata: Metadata = { alternates: { canonical: "/" } }

export default HomePage
