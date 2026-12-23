import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"

/** The key of the choice in `localStorage` (ADR 0049); without it the site looks as the system does. */
export const THEME_KEY = "egg.theme"

/** What a person may choose; `system` follows the device and changes together with it. */
export const THEMES: { value: string; label: string; Icon: LucideIcon }[] = [
  { value: "system", label: "Системная", Icon: Monitor },
  { value: "light", label: "Светлая", Icon: Sun },
  { value: "dark", label: "Тёмная", Icon: Moon },
]
