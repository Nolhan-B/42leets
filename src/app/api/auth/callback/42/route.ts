import { cookies } from "next/headers";
import { connection, type NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/infra/auth/oauth";
import { FortyTwoApiClient } from "@/infra/forty-two/api-client";
import { FortyTwoApiGateway } from "@/infra/forty-two/gateway";
import { oauthConfig } from "@/server/config";
import { applyTokens, getSession, safeNextPath } from "@/server/session";

/** Retour de l'intra : vérifie l'état, échange le code et ouvre la session. */
export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const store = await cookies();
  const expectedState = store.get("oauth_state")?.value;
  const next = safeNextPath(store.get("oauth_next")?.value ?? null);
  store.delete("oauth_state");
  store.delete("oauth_next");

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/?error=login", request.url));
  }

  try {
    const tokens = await exchangeCode(oauthConfig(), code);
    const student = await new FortyTwoApiGateway(
      new FortyTwoApiClient(tokens.accessToken),
    ).getMe();

    const session = await getSession();
    session.userId = student.id;
    session.login = student.login;
    session.imageUrl = student.imageUrl;
    applyTokens(session, tokens);
    await session.save();
  } catch (error) {
    console.error("[auth] échec de la connexion 42", error);
    return NextResponse.redirect(new URL("/?error=login", request.url));
  }

  return NextResponse.redirect(new URL(next, request.url));
}
