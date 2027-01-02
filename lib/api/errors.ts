import type { components } from "./schema"

export type ProblemDetail = components["schemas"]["ProblemDetail"]
export type FieldError = components["schemas"]["FieldError"]

/** An answer of the API that is an error: the HTTP status and, when the body is a problem document, its stable code. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly problem: ProblemDetail | null

  constructor(status: number, problem: ProblemDetail | null) {
    super(problem?.title ?? `HTTP ${status}`)
    this.name = "ApiError"
    this.status = status
    this.code = problem?.code ?? `HTTP_${status}`
    this.problem = problem
  }
}

/** There was no answer at all: no network, or the connection broke on the way. Nobody knows whether the server has done what was asked. */
export class ConnectionError extends Error {
  constructor(cause: unknown) {
    super("no answer", { cause })
    this.name = "ConnectionError"
  }
}

/** Something went wrong on the page itself, and the message says what, in words for a person. */
export class ShownError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ShownError"
  }
}

/** Whether the same read may well go through later: nobody has answered, or the server is busy or starting. Any other refusal stays what it is. */
export function mayPass(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status === 429 || error.status >= 500
}

/** Whether a response body is a `ProblemDetail`: clients branch on `code`, never on `title`. */
export function isProblemDetail(value: unknown): value is ProblemDetail {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.code === "string" && typeof candidate.status === "number" && typeof candidate.title === "string"
}

export function toApiError(status: number, body: unknown): ApiError {
  return new ApiError(status, isProblemDetail(body) ? body : null)
}

/** What is said when the session has ended; `FormAlert` adds the way to the login page to it (ADR 0061). */
export const LOGIN_NEEDED = "Нужно войти."

/** The image was used already or deleted by the clean-up; the operations that take several images answer it with a general code. */
export const PHOTO_GONE = "Одно из фото больше недоступно: уберите фото и добавьте их заново."

// What a person is told for the codes they can meet. A code that is not here gets the general text of its status.
const MESSAGES: Record<string, string> = {
  VALIDATION_FAILED: "Проверьте введённые данные.",
  INVALID_CREDENTIALS: "Неверная почта или пароль.",
  ACCOUNT_SUSPENDED: "Аккаунт приостановлен. Причину мы написали в письме на эту почту.",
  EMAIL_TAKEN: "Этот адрес уже зарегистрирован.",
  EMAIL_NOT_VERIFIED: "Подтвердите адрес почты.",
  EMAIL_ALREADY_VERIFIED: "Адрес уже подтверждён.",
  TOKEN_INVALID: "Ссылка недействительна или устарела.",
  CODE_INVALID: "Код неверный или устарел. Проверьте последнее письмо или отправьте новое.",
  PASSWORD_INCORRECT: "Текущий пароль введён неверно.",
  EMAIL_UNCHANGED: "Это и есть адрес вашего аккаунта.",
  NO_EMAIL_CHANGE: "Смена адреса уже отменена или устарела. Начните её заново.",
  UNSUBSCRIBE_TOKEN_INVALID: "Ссылка для отписки недействительна.",
  OWNER_NOT_ACTIVE: "Аккаунт владельца витрины не активен.",
  CONTENT_NOT_PENDING: "Этот материал уже не ждёт проверки: решение приняли в другом окне. Карточка обновлена.",
  RATE_LIMITED: "Слишком много попыток. Попробуйте чуть позже.",
  CLIENT_UPGRADE_REQUIRED: "Обновите страницу.",
  SERVICE_BUSY: "Сервис занят. Попробуйте ещё раз через минуту.",
  UNAUTHENTICATED: LOGIN_NEEDED,
  FORBIDDEN: "Недостаточно прав.",
  NOT_FOUND: "Не найдено.",
  PHOTO_NOT_FOUND: PHOTO_GONE,
  CREATOR_PROFILE_EXISTS: "Витрина уже создана.",
  SHOWCASE_MINIMUM_VIOLATION: "Нельзя убрать то, без чего витрина не может быть опубликована.",
  SHOWCASE_MINIMUM_NOT_MET: "Витрина ещё не готова к отправке на проверку.",
  INVALID_SHOWCASE_STATE: "В этом состоянии витрины действие недоступно.",
  CONTENT_CHANGED: "Пока карточка была открыта, мастер изменил витрину. Ничего не одобрено: посмотрите её ещё раз, она уже обновлена.",
  LISTING_LIMIT: "На витрине уже 500 позиций, больше нельзя. Удалите ненужные и добавьте новую.",
  PORTFOLIO_LIMIT: "На витрине уже 300 работ, больше нельзя. Удалите старые и добавьте новые.",
  LISTING_PHOTO_LIMIT: "У позиции уже максимум фотографий.",
  PORTFOLIO_ORDER_MISMATCH: "Работы изменились в другом окне. Теперь они показаны как есть: переставьте ещё раз.",
  CANNOT_MESSAGE_SELF: "Нельзя написать самому себе.",
  OWN_SHOWCASE: "Это ваша витрина.",
  OWN_TARGET: "На свою витрину и её материалы жаловаться нельзя.",
  COMPLAINT_EXISTS: "Вы уже пожаловались на это, жалоба ждёт решения.",
  COMPLAINT_RESOLVED: "По этой жалобе уже приняли решение. Обновите страницу.",
  ORDER_PENDING: "Предыдущий запрос или предложение этой паре ещё ждёт ответа.",
  ORDERS_PAUSED: "Мастер сейчас не принимает заказы: до какого дня, сказано на его витрине. Написать ему можно.",
  LISTING_PRICE_CHANGED: "Мастер изменил цену этой позиции. Посмотрите, что теперь написано в этом окне, и отправьте запрос ещё раз.",
  ORDER_STATE: "Заказ уже изменился. Посмотрите, что с ним сейчас: он обновлён.",
  PUBLIC_SHOWCASE_REQUIRED: "Нужна опубликованная витрина.",
  TENDER_STATE: "Заявка уже закрыта.",
  BID_GONE: "Мастер изменил или отозвал этот отклик. Посмотрите список ещё раз.",
  BID_UNAVAILABLE: "Витрина этого мастера сейчас скрыта, выбрать отклик нельзя.",
  PUSH_SERVICE_UNKNOWN: "Мы не знаем службу уведомлений этого браузера, поэтому включить их здесь нельзя. Письма приходят как раньше.",
  FEATURE_NOT_READY: "На сервере не хватает настроек для этой функции.",
  COUNTERPART_DELETED: "Собеседник удалил аккаунт, писать ему больше нельзя.",
  COUNTERPART_UNAVAILABLE: "Аккаунт второй стороны приостановлен, договориться сейчас нельзя.",
  CANNOT_SUSPEND_ADMIN: "Администратора нельзя приостановить.",
  SHOWCASE_SUSPENDED: "Эта витрина приостановлена. Сначала снимите приостановку.",
  FEEDBACK_EXISTS: "Вы уже оставили отзыв этому мастеру.",
  FEEDBACK_NOT_ALLOWED: "Оставить отзыв этому мастеру сейчас нельзя.",
  IMAGE_TOO_LARGE: "Изображение слишком большое.",
}

const SITE_SILENT = "Сайт сейчас не отвечает. Попробуйте ещё раз через минуту."

const STATUS_MESSAGES: Record<number, string> = {
  400: "Проверьте введённые данные.",
  401: LOGIN_NEEDED,
  403: "Недостаточно прав.",
  404: "Не найдено.",
  409: "Действие сейчас недоступно.",
  413: "Файл слишком большой.",
  415: "Этот тип файла не подходит.",
  422: "Действие не выполнено.",
  426: "Обновите страницу.",
  429: "Слишком много попыток. Попробуйте чуть позже.",
  502: SITE_SILENT,
  504: SITE_SILENT,
  503: "Сервис занят. Попробуйте ещё раз через минуту.",
}

const GENERAL_MESSAGE = "Что-то пошло не так. Попробуйте ещё раз."
const NO_CONNECTION = "Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз."

/** The text for a person: by the code, else by the status, else a general one. Never the `title` or `detail` of the server. */
export function messageOf(error: ApiError): string {
  return MESSAGES[error.code] ?? STATUS_MESSAGES[error.status] ?? GENERAL_MESSAGE
}

/** The text for a person for any failure of a call: an `ApiError` by its code, a lost connection by its name, anything else (a bug) in general words. */
export function errorTextOf(error: unknown): string {
  if (error instanceof ConnectionError) return NO_CONNECTION
  if (error instanceof ShownError) return error.message
  return error instanceof ApiError ? messageOf(error) : GENERAL_MESSAGE
}

// What a person is told for the codes of a single field (`errors[].code` of a `VALIDATION_FAILED` answer).
const FIELD_MESSAGES: Record<string, string> = {
  REQUIRED: "Обязательное поле.",
  BLANK: "Поле не может быть пустым.",
  INVALID_FORMAT: "Неверный формат.",
  INVALID_SIZE: "Недопустимая длина.",
  OUT_OF_RANGE: "Значение вне допустимых пределов.",
  INVALID_CHARACTERS: "В тексте есть недопустимые символы.",
  IN_THE_PAST: "Эта дата уже прошла.",
  TOO_FAR: "Проверьте год: дата слишком далеко.",
  LINK_NOT_ALLOWED: "Уберите адрес сайта: имя уходит в письма, ссылок в нём быть не может.",
  COMMON_PASSWORD: "Этот пароль слишком распространён. Придумайте другой.",
  FORMULA_SYNTAX: "Формулу не удалось прочитать: проверьте скобки, знаки и запятые.",
  FORMULA_UNKNOWN_NAME: "В формуле есть имя, которого нет среди вопросов и цен.",
  FORMULA_RESULT: "При крайних ответах формула даёт бесконечную или отрицательную цену.",
  BAD_RANGE: "Минимум должен быть меньше максимума.",
  BAD_STEP: "Шаг должен быть больше нуля и делить диапазон не больше чем на 1000 частей.",
  BAD_OPTION_COUNT: "Нужно от 2 до 12 вариантов.",
  DUPLICATE: "Такое имя уже есть.",
  RESERVED: "Это имя занято: min и max — функции.",
  NOT_ALLOWED_FOR_KIND: "Это поле не подходит для такого вида вопроса.",
  NAME_TAKEN: "Такое название уже есть.",
  UNKNOWN_CITY: "Этого города больше нет в списке. Выберите другой.",
  UNKNOWN_CATEGORY: "Этой категории больше нет в списке. Выберите другую.",
  NOT_A_SUBCATEGORY: "Этой подкатегории больше нет в списке. Выберите другую.",
  UNKNOWN_OPTION: "Такой характеристики больше нет. Обновите страницу.",
  OPTION_NOT_FOR_LISTING: "Эта характеристика не подходит для категории или типа позиции.",
  ONE_OPTION_ONLY: "Здесь можно выбрать только один вариант.",
  OPTION_ARCHIVED: "Этот вариант больше не предлагается. Выберите другой.",
  UNKNOWN_LISTING: "Эта позиция больше не ваша или удалена. Обновите страницу.",
}

/** The text for the first problem of a field of a `VALIDATION_FAILED` answer, or the general text of the error. */
export function fieldTextOf(error: unknown): string {
  if (!(error instanceof ApiError)) return errorTextOf(error)
  const first = error.problem?.errors?.[0]
  return first ? (FIELD_MESSAGES[first.code] ?? messageOf(error)) : messageOf(error)
}

const GENERAL_FIELD_MESSAGE = "Недопустимое значение."

/** The per-field errors of a `VALIDATION_FAILED` answer by the path of the field, for the forms: by code, never the text of the server. */
export function fieldErrorsOf(error: ApiError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const item of error.problem?.errors ?? []) {
    result[item.field] = FIELD_MESSAGES[item.code] ?? GENERAL_FIELD_MESSAGE
  }
  return result
}
