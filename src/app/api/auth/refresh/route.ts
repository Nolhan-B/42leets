import { connection, type NextRequest, NextResponse } from "next/server";
import { RefreshError, refreshTokens } from "@/infra/auth/oauth";
import { oauthConfig } from "@/server/config";
import { applyTokens, getSession, safeNextPath } from "@/server/session";
import { shouldDestroySessionAfterRefreshFailure } from "@/server/session-state";

/** Renouvelle le token expiré puis renvoie vers la page demandée. */
export async function GET(request: NextRequest) {
  await connection();
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const session = await getSession();

  if (!session.refreshToken) {
    session.destroy();
    return NextResponse.redirect(
      new URL(`/api/auth/login?next=${encodeURIComponent(next)}`, request.url),
    );
  }

  try {
    applyTokens(session, await refreshTokens(oauthConfig(), session.refreshToken));
    await session.save();
    return NextResponse.redirect(new URL(next, request.url));
  } catch (error) {
    console.error("[auth] échec du refresh", error);
    if (error instanceof RefreshError && !shouldDestroySessionAfterRefreshFailure(error.status)) {
      // Intra indisponible : on garde la session et on le dit.
      return NextResponse.redirect(new URL("/?error=intra", request.url));
    }
    session.destroy();
    return NextResponse.redirect(
      new URL(`/api/auth/login?next=${encodeURIComponent(next)}`, request.url),
    );
  }
}
