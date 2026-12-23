/** Where the first link of the header leads: every frame with the header puts these on the block of its content, past the navigation. */
export const CONTENT_ID = "content"

/** The block takes the focus from the link without a ring around the whole page, and stops below the header that stays on top. */
export const CONTENT_TARGET = { id: CONTENT_ID, tabIndex: -1 } as const
