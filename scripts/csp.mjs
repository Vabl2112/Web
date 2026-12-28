/** The addresses of Yandex Metrika that its counter uses, from the general list of its documentation; Webvisor's are not here, it is off. */
export const METRIKA_ORIGINS = [
  "ru", "az", "by", "co.il", "com", "com.am", "com.ge", "com.tr", "ee", "fr", "kg", "kz", "lt", "lv", "md", "tj", "tm", "uz",
].map((zone) => `https://mc.yandex.${zone}`)

/**
 * The origin of [address], such as `https://media.example.org` (a path or a trailing slash is dropped), or nothing. next.config.mjs asks
 * for it, so a value that is not an address stops the build.
 *
 * @param {string} [address]
 */
export function originOf(address = "") {
  return address.trim() === "" ? "" : new URL(address.trim()).origin
}

/**
 * The `Content-Security-Policy` of every page (P5.1), made by proxy.ts for each answer. The images of the API come from the media address,
 * so that origin is the only one besides this site that may supply images (`EGG_MEDIA_ORIGIN`, AC-44). Nothing may be framed, embedded
 * or sent as a form to another site.
 *
 * A script runs only when it carries the [nonce] of this very answer, or when such a script has loaded it (`strict-dynamic`, ADR 0055): a
 * script that somebody has smuggled into a text knows no nonce. The origins beside it are for browsers that do not know `strict-dynamic`;
 * they are this site and Yandex Metrika (ADR 0033), whose counter also sends to whichever `mc.yandex.*` serves the visitor. In development
 * React Refresh needs `eval`. The only worker is the one of the notifications, `/sw.js` (ADR 0070); without a line of its own it would fall
 * under the rule for scripts, which knows no address.
 *
 * @param {{ nonce: string, mediaOrigin?: string, development?: boolean }} options
 */
export function contentSecurityPolicy({ nonce, mediaOrigin = "", development = false }) {
  const media = [originOf(mediaOrigin)].filter(Boolean)
  return [
    "default-src 'self'",
    `script-src ${["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : []), "https://mc.yandex.ru", "https://yastatic.net"].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${["'self'", "data:", ...media, ...METRIKA_ORIGINS].join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${["'self'", ...METRIKA_ORIGINS].join(" ")}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ")
}
