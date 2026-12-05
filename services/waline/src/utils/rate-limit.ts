import type { RateLimitBinding } from "../env.js";

/**
 * Cloudflare Workers rate limiting binding (optional in local tests).
 * When the binding is not configured we deliberately allow the request:
 * local development and the existing test suite do not provide it.
 */
export async function allowRequest(
	binding: RateLimitBinding | undefined,
	key: string,
): Promise<boolean> {
	if (!binding) return true;
	try {
		return (await binding.limit({ key })).success;
	} catch {
		return true;
	}
}

export function clientIp(request: Request): string {
	return request.headers.get("CF-Connecting-IP") || "unknown";
}

export function rateLimited(c: {
	json: (body: unknown, status?: number) => Response;
}): Response {
	return c.json({ errno: 1, errmsg: "Too many requests, please try again later" }, 429);
}
