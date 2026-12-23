"use client"

import { useId } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { THEMES } from "@/lib/theme"

const TITLE = "Тема оформления"

/**
 * The button of the theme in the header. The icon comes from the styles, not from the state: the server does not know the theme, and the
 * choice is read only when the menu opens.
 */
export function ThemeMenu() {
  const { theme, setTheme } = useTheme()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label={TITLE}>
          <Sun aria-hidden className="size-5 dark:hidden" />
          <Moon aria-hidden className="hidden size-5 dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{TITLE}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {THEMES.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden className="text-muted-foreground" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The same choice as a row of three in the menu of a phone, whose header has no room for the button. */
export function ThemeRow() {
  const { theme, setTheme } = useTheme()
  const id = useId()
  return (
    <div className="flex flex-col gap-2 sm:hidden">
      <p id={id} className="text-sm text-muted-foreground">
        {TITLE}
      </p>
      <RadioGroup value={theme} onValueChange={setTheme} aria-labelledby={id} className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {THEMES.map(({ value, label, Icon }) => (
          <div key={value}>
            <RadioGroupItem value={value} id={`${id}-${value}`} className="peer sr-only" />
            <Label
              htmlFor={`${id}-${value}`}
              className="flex h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-md text-xs font-medium text-muted-foreground transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-data-[state=checked]:bg-background peer-data-[state=checked]:text-foreground peer-data-[state=checked]:shadow-sm"
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  )
}
