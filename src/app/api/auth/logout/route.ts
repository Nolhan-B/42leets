import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/session";

/**
 * Déconnexion : POST uniquement, et seulement depuis ce site, pour qu'un
 * formulaire hébergé ailleurs ne puisse pas déconnecter l'utilisateur.
 */
export async function POST(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const sameOrigin = site ? site === "same-origin" : origin === request.nextUrl.origin;
  if (!sameOrigin) {
    return NextResponse.json({ error: "Requête refusée" }, { status: 403 });
  }
  const session = await getSession();
  session.destroy();
  return NextResponse.redirect(new URL("/", request.url), 303);
}
