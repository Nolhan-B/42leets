import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/session";

/** Déconnexion : POST uniquement, pour qu'un simple lien ne déconnecte pas. */
export async function POST(request: NextRequest) {
  const session = await getSession();
  session.destroy();
  return NextResponse.redirect(new URL("/", request.url), 303);
}
