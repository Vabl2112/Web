import { connection } from "next/server"
import { metrikaIdOf } from "@/lib/metrika"

/**
 * The number of the Yandex Metrika counter (ADR 0033), read when a page is asked for: the image is built once for every environment
 * and gets `EGG_METRIKA_ID` when it starts, so a page must not keep the value of the build.
 */
export async function metrikaId(): Promise<number | null> {
  await connection()
  return metrikaIdOf(process.env.EGG_METRIKA_ID)
}
