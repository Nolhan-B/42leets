import { connection, type NextRequest, NextResponse } from "next/server";
import { getProjectRank, ProjectNotValidatedError } from "@/application/get-project-rank";
import { loadProfile } from "@/application/load-profile";
import { FortyTwoApiError, FortyTwoUnauthorizedError } from "@/infra/forty-two/api-client";
import { cache } from "@/server/config";
import { sessionForMutation } from "@/server/profile";
import { gatewayFor } from "@/server/session";

/** GET /api/rank?projectId=1314 : rang de validation campus et monde. */
export async function GET(request: NextRequest) {
  await connection();
  const projectId = Number(request.nextUrl.searchParams.get("projectId"));
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return NextResponse.json({ error: "projectId invalide" }, { status: 400 });
  }

  const session = await sessionForMutation();
  if (!session) {
    return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  }

  try {
    const gateway = gatewayFor(session);
    const profile = await loadProfile(gateway, cache(), session.userId, { now: new Date() });
    const ranks = await getProjectRank(gateway, cache(), profile.student, projectId);
    return NextResponse.json(ranks);
  } catch (error) {
    if (error instanceof ProjectNotValidatedError) {
      return NextResponse.json({ error: "Projet non validé" }, { status: 404 });
    }
    if (error instanceof FortyTwoUnauthorizedError) {
      return NextResponse.json({ error: "Session expirée" }, { status: 401 });
    }
    if (error instanceof FortyTwoApiError && error.status === 429) {
      return NextResponse.json({ error: "API 42 saturée, réessaie dans une minute" }, { status: 503 });
    }
    console.error("[rank]", error);
    return NextResponse.json({ error: "Erreur de l'API 42" }, { status: 502 });
  }
}
