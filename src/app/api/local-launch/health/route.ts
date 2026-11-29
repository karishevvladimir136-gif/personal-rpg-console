import {
  hasTrustedLocalCredentials,
  isLoopbackRequest,
  isTrustedLocalOwnerRequest,
  localOwnerModeAllowed,
} from "@/lib/server/trusted-local-owner";
import { fakeDmModelEnabled } from "@/lib/server/dm/model/fake";

export async function GET(request: Request) {
  if (
    !localOwnerModeAllowed(process.env) ||
    !isLoopbackRequest(request.url, request.headers)
  )
    return new Response(null, { status: 404 });
  return Response.json(
    {
      app: "personal-rpg-console",
      trustedLocalOwner:
        isTrustedLocalOwnerRequest(request.url, request.headers, process.env) &&
        hasTrustedLocalCredentials(process.env),
      // PLAY_PACKAGE_1: the headless Game-screen test runs only against a stand-in server (no model is billed).
      standIn: fakeDmModelEnabled(),
    },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
