"use client"

import { useRef, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { ReviewBadge } from "@/components/cabinet/badges"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { TextAreaField } from "@/components/cabinet/fields"
import { EggImage } from "@/components/egg-image"
import { DraftNotice } from "@/components/draft-notice"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EarlyPart } from "@/components/early-part"
import { LoadFailure } from "@/components/load-failure"
import { useQuestion } from "@/components/question"
import { useDraft } from "@/hooks/use-draft"
import { useUnsavedWarning } from "@/lib/unsaved"
import { expectGone, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, PHOTO_GONE, errorTextOf } from "@/lib/api/errors"
import type { MyListing } from "@/lib/cabinet"
import { refreshCabinet, useMyListings, useMyPosts } from "@/lib/cabinet-hooks"
import { useCreationKey } from "@/lib/creation-key"
import { IMAGE_TYPES, uploadImage } from "@/lib/media"
import { ownChangesOver } from "@/lib/own-changes"
import { MY_POSTS } from "@/lib/reads"
import {
  MAX_POST_LISTINGS,
  MAX_POST_PHOTOS,
  MAX_POST_TEXT,
  type MyPost,
  postDateText,
  postInputOf,
  postPhotosProblem,
  postTextProblem,
  toggleListing,
} from "@/lib/posts"

/** The answer to a post over the daily limit says what the limit is, not only "too many attempts". */
function postErrorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "RATE_LIMITED") return "Сегодня уже 10 постов. Новый можно будет написать позже."
  return errorTextOf(error)
}

/** Up to three own listings, ticked in the order they were chosen; the others wait while three are ticked. */
function ListingChoice({ listings, chosen, onChange }: { listings: MyListing[]; chosen: string[]; onChange(next: string[]): void }) {
  if (listings.length === 0) return null
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Позиции в посте (до {MAX_POST_LISTINGS})</legend>
      {listings.map((listing) => {
        const checked = chosen.includes(listing.id)
        return (
          <label key={listing.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-foreground"
              checked={checked}
              disabled={!checked && chosen.length >= MAX_POST_LISTINGS}
              onChange={() => onChange(toggleListing(chosen, listing.id))}
            />
            {listing.title}
          </label>
        )
      })}
    </fieldset>
  )
}

const BLANK_POST = { text: "", chosen: [] as string[] }

/** A new post: photos (their order is the order of the carousel), a text and the listings; it waits for approval after sending. */
function NewPost({ listings }: { listings: MyListing[] }) {
  const input = useRef<HTMLInputElement>(null)
  // The photos uploaded already: a send that failed after the uploads does not upload them again.
  const uploaded = useRef(new Map<File, string>())
  const [files, setFiles] = useState<File[]>([])
  const [{ text, chosen }, setPost, draft] = useDraft("post:new", BLANK_POST)
  // The files are the browser's and cannot be kept with the draft: leaving with them asks first.
  useUnsavedWarning(files.length > 0)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const add = (picked: FileList | null) => {
    const all = [...files, ...Array.from(picked ?? [])]
    const next = all.slice(0, MAX_POST_PHOTOS)
    setFailure(all.length > MAX_POST_PHOTOS ? `В посте не больше ${MAX_POST_PHOTOS} фото: лишние не добавлены.` : postPhotosProblem(next))
    setFiles(next)
  }

  const creation = useCreationKey("post:new")
  const send = async () => {
    const problem = postPhotosProblem(files) ?? postTextProblem(text)
    if (problem) return setFailure(problem)
    setBusy(true)
    setFailure(null)
    try {
      const photoMediaIds: string[] = []
      for (const file of files) {
        const id = uploaded.current.get(file) ?? (await uploadImage(file)).id
        uploaded.current.set(file, id)
        photoMediaIds.push(id)
      }
      const body = { photoMediaIds, ...postInputOf(text, chosen) }
      await unwrap(api.POST("/v1/me/posts", { params: { header: creation.header(body) }, body }))
      creation.done()
      await refreshCabinet()
      uploaded.current.clear()
      setFiles([])
      draft.clear()
    } catch (error) {
      setFailure(error instanceof ApiError && error.code === "NOT_FOUND" ? PHOTO_GONE : postErrorText(error))
    }
    setBusy(false)
  }

  return (
    <section className="flex max-w-xl flex-col gap-4 rounded-xl border border-border p-4">
      <h3 className="font-semibold">Новый пост</h3>
      {failure ? <FormAlert message={failure} /> : null}
      <input
        ref={input}
        type="file"
        multiple
        accept={IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          add(event.target.files)
          event.target.value = ""
        }}
      />
      {files.length > 0 ? (
        <ol className="flex flex-col gap-1 text-sm">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center gap-2">
              <span className="truncate">
                {index + 1}. {file.name}
              </span>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setFiles(files.filter((_, other) => other !== index))}>
                Убрать
              </Button>
            </li>
          ))}
        </ol>
      ) : null}
      <Button type="button" variant="outline" className="w-fit" disabled={busy || files.length >= MAX_POST_PHOTOS} onClick={() => input.current?.click()}>
        {files.length === 0 ? "Выбрать фото" : "Добавить фото"}
      </Button>
      <p className="text-sm text-muted-foreground">
        От 1 до {MAX_POST_PHOTOS} фото. После публикации фото не меняются: чтобы заменить их, удалите пост и напишите новый.
      </p>
      <DraftNotice shown={draft.restored} onDrop={draft.clear} />
      <TextAreaField
        label="Текст"
        hint={`Необязательно, до ${MAX_POST_TEXT} символов.`}
        rows={4}
        limit={MAX_POST_TEXT}
        value={text}
        onChange={(event) => setPost((post) => ({ ...post, text: event.target.value }))}
      />
      <ListingChoice listings={listings} chosen={chosen} onChange={(next) => setPost((post) => ({ ...post, chosen: next }))} />
      <Button type="button" className="w-fit" disabled={busy || files.length === 0} onClick={() => void send()}>
        {busy ? "Публикуем…" : "Опубликовать"}
      </Button>
    </section>
  )
}

interface EditPostProps {
  post: MyPost
  listings: MyListing[]
  /** The post was deleted in another window meanwhile: there is nothing to change. */
  onGone(): void
}

const postFieldsOf = (post: MyPost) => ({ text: post.text ?? "", chosen: post.listingIds })

/** The form of "Изменить": the text and the listings; the photos stay. */
function EditPostForm({ post, listings, onDone, onGone }: EditPostProps & { onDone(): void }) {
  const [stored] = useState(() => postFieldsOf(post))
  const [{ text, chosen }, setPost, draft] = useDraft(`post:${post.id}`, stored)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const problem = postTextProblem(text)
    if (problem) return setFailure(problem)
    setBusy(true)
    setFailure(null)
    try {
      // The API takes the text and the listings together, and another window may have changed one of them since (ADR 0084).
      const now = (await unwrap(MY_POSTS.load(api))).items.find((mine) => mine.id === post.id)
      if (!now) {
        draft.clear()
        return onGone()
      }
      const fields = ownChangesOver(stored, { text, chosen }, postFieldsOf(now))
      await unwrap(api.PUT("/v1/me/posts/{id}", { params: { path: { id: post.id } }, body: postInputOf(fields.text, fields.chosen) }))
      draft.clear()
      await refreshCabinet()
      onDone()
    } catch (error) {
      setFailure(postErrorText(error))
    }
    setBusy(false)
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {failure ? <FormAlert message={failure} /> : null}
        <DraftNotice shown={draft.restored} onDrop={draft.clear} />
        <TextAreaField
          label="Текст"
          rows={5}
          limit={MAX_POST_TEXT}
          value={text}
          onChange={(event) => setPost((current) => ({ ...current, text: event.target.value }))}
        />
        <ListingChoice listings={listings} chosen={chosen} onChange={(next) => setPost((current) => ({ ...current, chosen: next }))} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Отмена
        </Button>
        <Button type="button" disabled={busy} onClick={() => void save()}>
          {busy ? "Сохраняем…" : "Сохранить"}
        </Button>
      </DialogFooter>
    </>
  )
}

/** "Изменить" on a post. */
function EditPost({ post, listings, onGone, disabled }: EditPostProps & { disabled: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => setOpen(true)}>
        Изменить
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Изменить пост</DialogTitle>
            <DialogDescription>Фото не меняются. Если пост уже опубликован, правки видны сразу, а администратор проверит их позже.</DialogDescription>
          </DialogHeader>
          {open ? <EditPostForm post={post} listings={listings} onDone={() => setOpen(false)} onGone={onGone} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function PostRow({ post, listings, busy, onRemove, onGone }: EditPostProps & { busy: boolean; onRemove(): void }) {
  const titles = post.listingIds.map((id) => listings.find((listing) => listing.id === id)?.title).filter((title) => title !== undefined)
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row">
      {post.photos[0] ? (
        <div className="relative w-32 shrink-0">
          <EggImage image={post.photos[0]} alt="" sizes="128px" className="aspect-[4/5] w-full rounded-lg object-cover" />
          {post.photos.length > 1 ? (
            <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1.5 text-xs text-white">+{post.photos.length - 1}</span>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ReviewBadge status={post.reviewStatus} />
          <span className="text-muted-foreground">{postDateText(post.publishedAt ?? post.createdAt)}</span>
        </div>
        {post.rejectionReason ? <p className="text-sm text-destructive">{post.rejectionReason}</p> : null}
        {post.text ? <p className="line-clamp-3 text-sm whitespace-pre-line">{post.text}</p> : null}
        {titles.length > 0 ? <p className="text-sm text-muted-foreground">Позиции: {titles.join(", ")}</p> : null}
        <div className="mt-auto flex flex-wrap gap-1">
          {/* A rejected post stays rejected and has no photos left: changing it would show nothing; it can only be deleted. */}
          {post.reviewStatus === "REJECTED" ? null : <EditPost post={post} listings={listings} onGone={onGone} disabled={busy} />}
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
            Удалить
          </Button>
        </div>
      </div>
    </li>
  )
}

function PostsBody() {
  const { data, error, isLoading, mutate } = useMyPosts()
  const listings = useMyListings().data?.items ?? []
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const posts = data?.items ?? []

  const remove = async (post: MyPost) => {
    if (busy || !(await ask({ title: "Удалить этот пост?", text: "Вернуть его будет нельзя.", yes: "Удалить", danger: true }))) return
    setBusy(true)
    setFailure(null)
    try {
      await expectGone(api.DELETE("/v1/me/posts/{id}", { params: { path: { id: post.id } } }))
    } catch (problem) {
      setFailure(errorTextOf(problem))
    }
    await refreshCabinet()
    setBusy(false)
  }

  const gone = () => {
    setFailure("Этого поста больше нет: его удалили в другом окне или на другом устройстве.")
    void refreshCabinet()
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Посты</h2>
      <p className="text-sm text-muted-foreground">
        Посты видят подписчики в ленте и все на вкладке «Посты» вашей витрины. Новый пост виден после проверки; не больше 10 постов в сутки.
      </p>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {question}
      <EarlyPart>
        <NewPost listings={listings} />
      </EarlyPart>
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data && posts.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Постов пока нет.</p> : null}
      <ul className="flex flex-col gap-3">
        {posts.map((post) => (
          <PostRow key={post.id} post={post} listings={listings} busy={busy} onRemove={() => void remove(post)} onGone={gone} />
        ))}
      </ul>
    </section>
  )
}

export function PostsManager() {
  return <CreatorGate>{() => <PostsBody />}</CreatorGate>
}
