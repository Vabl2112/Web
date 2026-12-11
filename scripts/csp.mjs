/**
 * The `Content-Security-Policy` of every page (P5.1). The images of the API come from the media address, so that origin is the only
 * one besides this site that may supply images (`EGG_MEDIA_ORIGIN`, AC-44). Next puts small inline scripts into every page to start
 * the app, so scripts may be inline; nothing else may be, and nothing may be framed, embedded or sent as a form to another site.
 * In development React Refresh needs `eval`.
 *
 * The counter of Yandex Metrika (ADR 0033) is allowed always: the policy is fixed when the image is built, and the number of the counter
 * comes when it starts. Its loader comes from `mc.yandex.ru`, and it sends to whichever `mc.yandex.*` serves the visitor.
 *
 * @param {{ mediaOrigin?: string, development?: boolean }} [options] `mediaOrigin` is an address such as `https://media.example.org`
 *   (a path or a trailing slash is dropped); a value that is not an address stops the build.
 */
/** The addresses of Yandex Metrika that its counter uses, from the general list of its documentation; Webvisor's are not here, it is off. */
export const METRIKA_ORIGINS = [
  "ru", "az", "by", "co.il", "com", "com.am", "com.ge", "com.tr", "ee", "fr", "kg", "kz", "lt", "lv", "md", "tj", "tm", "uz",
].map((zone) => `https://mc.yandex.${zone}`)

export function contentSecurityPolicy({ mediaOrigin = "", development = false } = {}) {
  const media = mediaOrigin.trim() === "" ? [] : [new URL(mediaOrigin.trim()).origin]
  return [
    "default-src 'self'",
    `script-src ${["'self'", "'unsafe-inline'", ...(development ? ["'unsafe-eval'"] : []), "https://mc.yandex.ru", "https://yastatic.net"].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${["'self'", "data:", ...media, ...METRIKA_ORIGINS].join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${["'self'", ...METRIKA_ORIGINS].join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ")
}
