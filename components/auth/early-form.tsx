"use client"

import { type ComponentProps, useSyncExternalStore } from "react"
import type { UseFormRegisterReturn } from "react-hook-form"

const nothingToWatch = () => () => {}

/**
 * Whether the code of the page has arrived. The server draws the forms of sign-in and registration before that, so on a slow connection a
 * person meets a form that looks ready and is not: the browser itself would send it. The button stays disabled until then, which also stops
 * the Enter key.
 */
export function useCodeReady(): boolean {
  return useSyncExternalStore(
    nothingToWatch,
    () => true,
    () => false,
  )
}

/** A form with a password or an address in it: whatever sends it without our code, `post` keeps the fields out of the address of the page. */
export function EarlyForm(props: ComponentProps<"form">) {
  return <form method="post" noValidate {...props} />
}

/** What `register` gives, for a field that may be filled in before our code arrives: react-hook-form would put its empty default there. */
export function keepTyped(field: UseFormRegisterReturn): UseFormRegisterReturn {
  return {
    ...field,
    ref: (element: HTMLInputElement | null) => {
      const typed = element?.value
      field.ref(element)
      if (!element || !typed || element.value === typed) return
      element.value = typed
      void field.onChange({ target: element, type: "change" })
    },
  }
}
