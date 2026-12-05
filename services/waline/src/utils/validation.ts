import type { Env } from "../env.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: unknown): value is string {
	return (
		typeof value === "string" &&
		value.length >= 3 &&
		value.length <= 255 &&
		EMAIL_PATTERN.test(value)
	);
}

export function isPassword(value: unknown): value is string {
	return typeof value === "string" && value.length >= 1 && value.length <= 1024;
}

export function isShortText(value: unknown, max = 255): value is string {
	return typeof value === "string" && value.length <= max;
}

/** Return a normalized http(s) URL, or null when the value is not safe. */
export function safeHttpUrl(value: unknown): string | null {
	if (typeof value !== "string" || value.length > 2048) return null;
	const text = value.trim();
	if (!text) return null;
	try {
		const url = new URL(text);
		return url.protocol === "https:" || url.protocol === "http:"
			? url.href
			: null;
	} catch {
		return null;
	}
}

/** Return a normalized internal page path, or null when it is not safe. */
export function safePagePath(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const path = value.trim();
	if (!path.startsWith("/") || path.startsWith("//")) return null;
	if (path.includes("://") || path.includes("\\")) return null;
	if (path !== "/" && (path.length < 2 || path.length > 1024)) return null;
	if (path.length > 1024) return null;
	return path;
}

/**
 * Cloudflare Turnstile is optional. When TURNSTILE_SECRET is configured the
 * client must submit the token returned by the Turnstile widget in `turnstile`.
 */
export async function verifyTurnstile(
	env: Env,
	token: unknown,
	ip: string,
): Promise<boolean> {
	if (!env.TURNSTILE_SECRET) return true;
	if (typeof token !== "string" || !token || token.length > 4096) return false;

	try {
		const body = new URLSearchParams({
			secret: env.TURNSTILE_SECRET,
			response: token,
			remoteip: ip,
		});
		const response = await fetch(
			"https://challenges.cloudflare.com/turnstile/v0/siteverify",
			{
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body,
				signal: AbortSignal.timeout(10000),
			},
		);
		if (!response.ok) return false;
		const data = (await response.json()) as { success?: boolean };
		return data.success === true;
	} catch {
		return false;
	}
}
