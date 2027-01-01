import { type Entered, z } from "@/lib/zod"
import { MAX_PRICE_MINOR, TOO_MUCH, type CreatorProfileInput, type ListingInput, type MyListing, type MyPortfolioItem, type PortfolioItemInput, type ShowcasePlace, minorOfRubles, rublesOfMinor, tagsOfText, textOfTags, type MyCreatorProfile, showcasePlaceOf } from "@/lib/cabinet"
import type { City } from "@/lib/catalog"

const MAX_TAGS = 10
const MAX_TAG_LENGTH = 30
const MAX_LEAD_DAYS = 365
/** The earliest year the contract takes for the start of a creator's work. */
export const FIRST_YEAR = 1950

/** Empty is fine (the year is optional); otherwise a whole year from 1950 to this one. */
export function experienceYearProblem(text: string, now: Date = new Date()): string | null {
  const trimmed = text.trim()
  if (trimmed === "") return null
  const year = Number(trimmed)
  const last = now.getFullYear()
  return Number.isInteger(year) && year >= FIRST_YEAR && year <= last ? null : `Год от ${FIRST_YEAR} до ${last}.`
}

/** «Стать мастером» (ADR 0041): the showcase is created with its name and its category, the first step of the way to its review. */
export const becomeCreatorSchema = z.object({
  displayName: z.string().trim().min(1, "Введите название витрины.").max(80, "Не длиннее 80 символов."),
  categoryId: z.string().min(1, "Выберите категорию."),
})

export type BecomeCreatorValues = Entered<typeof becomeCreatorSchema>

/** Every field of the showcase is optional on the API, so a draft can be saved step by step; the checklist says what is still missing. */
export const profileSchema = z.object({
  displayName: z.string().trim().max(80, "Не длиннее 80 символов."),
  bio: z.string().max(2000, "Не длиннее 2000 символов."),
  categoryId: z.string(),
  tags: z
    .string()
    .refine((text) => tagsOfText(text).length <= MAX_TAGS, `Не больше ${MAX_TAGS} тегов.`)
    .refine((text) => tagsOfText(text).every((tag) => tag.length <= MAX_TAG_LENGTH), `Тег не длиннее ${MAX_TAG_LENGTH} символов.`),
  /** The year the creator started, as the person types it; the site shows the years of experience from it. */
  experienceSinceYear: z
    .string()
    .superRefine((text, context) => {
      const problem = experienceYearProblem(text)
      if (problem) context.addIssue({ code: "custom", message: problem })
    })
    .optional(),
})

export type ProfileValues = Entered<typeof profileSchema>

export function profileValuesOf(profile: MyCreatorProfile): ProfileValues {
  return {
    displayName: profile.displayName ?? "",
    bio: profile.bio ?? "",
    categoryId: profile.category?.id ?? "",
    tags: textOfTags(profile.tags),
    experienceSinceYear: profile.experienceSinceYear === undefined ? "" : String(profile.experienceSinceYear),
  }
}

/** Everything the form of the showcase holds: its fields and the place, which lives beside them. */
export type ProfileFields = ProfileValues & { place: ShowcasePlace }

export const profileFieldsOf = (profile: MyCreatorProfile): ProfileFields => ({ ...profileValuesOf(profile), place: showcasePlaceOf(profile) })

/** The body of the save: empty name and category are left out (the API wants at least one character), the text fields go as they are. */
export function profileRequest(values: ProfileValues, place?: ShowcasePlace): CreatorProfileInput {
  const request: CreatorProfileInput = { bio: values.bio, tags: tagsOfText(values.tags) }
  if (values.displayName.trim() !== "") request.displayName = values.displayName.trim()
  if (values.categoryId !== "") request.categoryId = values.categoryId
  if (place?.where === "CITY" && place.city) request.cityId = place.city.id
  if (place?.where === "NATIONWIDE") request.nationwide = true
  // The form is sent whole and an omitted year is cleared, so an empty field simply leaves it out.
  if (values.experienceSinceYear && values.experienceSinceYear.trim() !== "") request.experienceSinceYear = Number(values.experienceSinceYear)
  return request
}

export const listingSchema = z
  .object({
    type: z.enum(["SERVICE", "READY_PRODUCT", "MADE_TO_ORDER"]),
    title: z.string().trim().min(1, "Введите название.").max(120, "Не длиннее 120 символов."),
    description: z.string().max(4000, "Не длиннее 4000 символов."),
    categoryId: z.string().min(1, "Выберите категорию."),
    subcategoryId: z.string(),
    price: z
      .string()
      .refine((text) => minorOfRubles(text) !== null, "Цена числом, например 1500 или 1500,50. Пусто — по договорённости.")
      .refine((text) => (minorOfRubles(text) ?? 0) <= MAX_PRICE_MINOR, TOO_MUCH),
    deliveryAvailable: z.boolean(),
    durationText: z.string().max(100, "Не длиннее 100 символов."),
    inStock: z.boolean(),
    leadTimeDays: z.string(),
    hidden: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.type !== "MADE_TO_ORDER") return
    const days = Number(values.leadTimeDays)
    if (!Number.isInteger(days) || days < 1 || days > MAX_LEAD_DAYS) {
      context.addIssue({ code: "custom", path: ["leadTimeDays"], message: `Срок от 1 до ${MAX_LEAD_DAYS} дней.` })
    }
  })

export type ListingValues = Entered<typeof listingSchema>

export const EMPTY_LISTING: ListingValues = {
  type: "SERVICE",
  title: "",
  description: "",
  categoryId: "",
  subcategoryId: "",
  price: "",
  deliveryAvailable: false,
  durationText: "",
  inStock: true,
  leadTimeDays: "",
  hidden: false,
}

export function listingValuesOf(listing: MyListing): ListingValues {
  return {
    type: listing.type,
    title: listing.title,
    description: listing.description,
    categoryId: listing.category.id,
    subcategoryId: listing.subcategory?.id ?? "",
    price: rublesOfMinor(listing.priceFromMinor),
    deliveryAvailable: listing.deliveryAvailable,
    durationText: listing.durationText ?? "",
    inStock: listing.inStock ?? true,
    leadTimeDays: listing.leadTimeDays === undefined ? "" : String(listing.leadTimeDays),
    hidden: listing.status === "HIDDEN",
  }
}

/** Everything the form of a listing holds: its fields, the city and the options of the features (ADR 0023), which live beside them. */
export type ListingFields = ListingValues & { city: City | null; optionIds: string[] }

export const EMPTY_LISTING_FIELDS: ListingFields = { ...EMPTY_LISTING, city: null, optionIds: [] }

export const listingFieldsOf = (listing: MyListing): ListingFields => ({
  ...listingValuesOf(listing),
  city: listing.city ?? null,
  optionIds: listing.features.flatMap((feature) => feature.options.map((option) => option.id)),
})

/**
 * The body of a save. A field that belongs to another type is never sent (the API refuses it), the price is left out for "by agreement",
 * and `attributes` (which this form does not edit yet) and the options of the features go back as they were so that saving does not erase
 * them.
 */
export function listingRequest(
  values: ListingValues,
  attributes?: Record<string, string>,
  cityId?: string,
  optionIds?: string[],
): ListingInput {
  const price = minorOfRubles(values.price)
  return {
    title: values.title.trim(),
    description: values.description,
    categoryId: values.categoryId,
    ...(values.subcategoryId !== "" ? { subcategoryId: values.subcategoryId } : {}),
    ...(typeof price === "number" ? { priceFromMinor: price } : {}),
    deliveryAvailable: values.deliveryAvailable,
    ...(values.type === "SERVICE" && values.durationText.trim() !== "" ? { durationText: values.durationText.trim() } : {}),
    ...(values.type === "READY_PRODUCT" ? { inStock: values.inStock } : {}),
    ...(values.type === "MADE_TO_ORDER" ? { leadTimeDays: Number(values.leadTimeDays) } : {}),
    ...(attributes ? { attributes } : {}),
    ...(cityId ? { cityId } : {}),
    // A save replaces the options of the features (ADR 0023): they are always sent, so a save that does not touch them keeps them.
    ...(optionIds ? { optionIds } : {}),
    status: values.hidden ? "HIDDEN" : "ACTIVE",
  }
}

export const portfolioSchema = z.object({
  title: z.string().trim().max(120, "Не длиннее 120 символов."),
  categoryId: z.string().min(1, "Выберите категорию."),
  subcategoryId: z.string(),
})

export type PortfolioValues = Entered<typeof portfolioSchema>

/** What the form of a work starts with when it changes a work that exists. */
export function portfolioValuesOf(item: MyPortfolioItem): PortfolioValues {
  return { title: item.title ?? "", categoryId: item.category.id, subcategoryId: item.subcategory?.id ?? "" }
}

/**
 * The fields of a work for the API, for a new work and for a change alike: the title and the subcategory go only when they are filled in
 * (a change replaces the fields, so what is left out is cleared).
 */
export function portfolioFields(values: PortfolioValues): PortfolioItemInput {
  return {
    categoryId: values.categoryId,
    ...(values.title.trim() !== "" ? { title: values.title.trim() } : {}),
    ...(values.subcategoryId !== "" ? { subcategoryId: values.subcategoryId } : {}),
  }
}
