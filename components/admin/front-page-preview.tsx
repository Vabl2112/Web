"use client"

import { FormAlert } from "@/components/auth/form-alert"
import { LandingSections } from "@/components/home/landing"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useRead } from "@/lib/api/hooks"
import type { ShownFrontPage } from "@/lib/front-page"
import { readLanding } from "@/lib/landing-data"

/**
 * The page a guest would see with the texts that are not saved yet: the same sections with the same works and masters, over the whole
 * window, so the layout is the one of this screen. Nothing in it can be pressed (`inert`).
 */
export function FrontPagePreview({ page, onClose }: { page: ShownFrontPage | null; onClose(): void }) {
  const { data, error } = useRead(page ? "front-page-preview" : null, () => readLanding(api), { revalidateOnFocus: false })
  return (
    <Dialog open={page !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="block h-dvh w-screen max-w-none overflow-y-auto rounded-none border-0 p-0 sm:max-w-none">
        <div className="border-b border-border px-4 py-3 pr-12">
          <DialogTitle className="text-base">Предпросмотр главной</DialogTitle>
          <DialogDescription>Так её увидит гость. Изменения ещё не сохранены, ссылки здесь не нажимаются.</DialogDescription>
        </div>
        {error ? <FormAlert message={errorTextOf(error)} /> : null}
        {!data && !error ? <p className="p-4 text-muted-foreground">Загружаем…</p> : null}
        {data && page ? (
          <div inert>
            <LandingSections {...data} page={page} />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
