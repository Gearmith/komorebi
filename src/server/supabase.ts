/*
 * The database, through the Data API of Supabase. Only the server has the key:
 * the browser never talks to Supabase. Tables: `supabase/schema.sql`.
 */

const TIMEOUT_MS = 10_000;

/** Whether this deployment has a database. Without one the library stays on the device. */
export function hasDatabase(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export class DatabaseError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DatabaseError";
  }
}

interface QueryOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Options of PostgREST, such as `return=representation`. */
  prefer?: string;
}

/**
 * Runs one request on a table.
 *
 * @param path Table and filters, as in `library?id=eq.owner`.
 * @throws {DatabaseError} when the database does not answer or refuses.
 */
export async function query<T = null>(path: string, { method = "GET", body, prefer }: QueryOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(new URL(`/rest/v1/${path}`, process.env.SUPABASE_URL), {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        apikey: process.env.SUPABASE_SECRET_KEY!,
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(prefer && { Prefer: prefer }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new DatabaseError(0, "The database did not answer");
  }
  const text = await response.text();
  if (!response.ok) throw new DatabaseError(response.status, `The database answered ${response.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : null) as T;
}

/** Response for a route that needed the database. The detail stays in the server log. */
export function databaseFailure(error: unknown): Response {
  if (!(error instanceof DatabaseError)) throw error;
  console.error(error.message);
  return Response.json({ error: { kind: "database", message: "The database is not available" } }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
