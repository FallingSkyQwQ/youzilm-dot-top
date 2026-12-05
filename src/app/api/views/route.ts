import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getPost } from "@/lib/content";

export const dynamic = "force-dynamic";

type Statement = {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
};

type ViewsDatabase = {
  prepare(query: string): Statement;
};

type RateLimitBinding = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function cleanPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/")) return null;
  if (path.length < 2 || path.length > 512) return null;
  if (path.includes("://") || path.includes("\\")) return null;
  return path;
}

function getEnv(): {
  VIEWS_DB?: ViewsDatabase;
  VIEWS_RATE_LIMITER?: RateLimitBinding;
} {
  try {
    return getCloudflareContext().env as unknown as {
      VIEWS_DB?: ViewsDatabase;
      VIEWS_RATE_LIMITER?: RateLimitBinding;
    };
  } catch {
    return {};
  }
}

function getDb(): ViewsDatabase | null {
  return getEnv().VIEWS_DB ?? null;
}

function isArticlePath(path: string): boolean {
  const match = path.match(/^\/articles\/([a-z0-9][a-z0-9-]*)$/);
  if (!match) return false;
  // zh-only posts are also valid English fallback routes, so either lookup
  // is enough to prove the slug exists.
  return Boolean(getPost("zh", match[1]) || getPost("en", match[1]));
}

export async function GET(request: Request): Promise<Response> {
  const path = cleanPath(new URL(request.url).searchParams.get("path"));
  if (!path) return json({ error: "invalid path" }, 400);
  if (!isArticlePath(path)) return json({ error: "unknown article" }, 404);

  const db = getDb();
  if (!db) return json({ count: 0, enabled: false });

  try {
    const row = await db
      .prepare("SELECT count FROM views WHERE path = ?1")
      .bind(path)
      .first<{ count: number }>();
    return json({ count: row?.count ?? 0, enabled: true });
  } catch {
    return json({ count: 0, enabled: false });
  }
}

export async function POST(request: Request): Promise<Response> {
  let path: string | null = null;
  try {
    const body = (await request.json()) as { path?: unknown };
    path = cleanPath(body.path);
  } catch {
    path = null;
  }
  if (!path) return json({ error: "invalid path" }, 400);
  if (!isArticlePath(path)) return json({ error: "unknown article" }, 404);

  const env = getEnv();
  const db = env.VIEWS_DB;
  if (!db) return json({ count: 0, enabled: false });

  if (env.VIEWS_RATE_LIMITER) {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    try {
      const allowed = await env.VIEWS_RATE_LIMITER.limit({ key: `views:${ip}` });
      if (!allowed.success) return json({ error: "too many requests" }, 429);
    } catch {
      // A limiter outage should not hide the counter entirely.
    }
  }

  try {
    await db
      .prepare(
        `INSERT INTO views (path, count, updated_at)
         VALUES (?1, 1, datetime('now'))
         ON CONFLICT(path) DO UPDATE SET
           count = count + 1,
           updated_at = datetime('now')`,
      )
      .bind(path)
      .run();

    const row = await db
      .prepare("SELECT count FROM views WHERE path = ?1")
      .bind(path)
      .first<{ count: number }>();

    return json({ count: row?.count ?? 1, enabled: true });
  } catch {
    return json({ count: 0, enabled: false });
  }
}
