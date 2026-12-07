import { cookies } from "next/headers";
import { connection, type NextRequest, NextResponse } from "next/server";
import { createAuthorization } from "@/infra/auth/oauth";
import { oauthConfig } from "@/server/config";
import { safeNextPath } from "@/server/session";

const OAUTH_COOKIE_MAX_AGE = 10 * 60;

/** Redirige vers l'écran d'autorisation de l'intra 42. */
export async function GET(request: NextRequest) {
  await connection();
  const { url, state } = createAuthorization(oauthConfig());
  const store = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: OAUTH_COOKIE_MAX_AGE,
  };
  store.set("oauth_state", state, options);
  store.set("oauth_next", safeNextPath(request.nextUrl.searchParams.get("next")), options);
  return NextResponse.redirect(url);
}
