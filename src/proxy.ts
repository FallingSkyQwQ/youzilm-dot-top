import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase();
  // Only redirect the site's own canonical www host. Trusting every `www.*`
  // Host header turns this into an open redirect.
  if (host === "www.youzilm.top") {
    const url = request.nextUrl.clone();
    url.protocol = "https";
    url.host = "youzilm.top";
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon-|apple-icon|og).*)"],
};
