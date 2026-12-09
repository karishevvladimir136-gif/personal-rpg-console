import {
  ownerLibraryError,
  ownerLibraryService,
} from "@/lib/server/world-library/authoring";
import { readWriteRequest } from "@/lib/persistence/http-policy";
import { errorResponse, publicJson } from "@/lib/persistence/route-response";
import { ensure, uuid } from "@/lib/world-library/validation";

// Deliberately separate from campaign Library and campaign read APIs.
export async function GET(request: Request) {
  try {
    const service = await ownerLibraryService();
    const params = new URL(request.url).searchParams;
    ensure(
      [...params.keys()].every((key) => ["kind", "versionId"].includes(key)),
    );
    if (!params.size) return publicJson(await service.read());
    ensure(
      params.size === 2 &&
        params.getAll("kind").length === 1 &&
        params.getAll("versionId").length === 1,
    );
    const versionId = uuid(params.get("versionId"));
    ensure(params.get("kind") === "source" || params.get("kind") === "pack");
    return publicJson(
      params.get("kind") === "source"
        ? await service.source(versionId)
        : await service.pack(versionId),
    );
  } catch (cause) {
    return errorResponse(ownerLibraryError(cause));
  }
}

export async function POST(request: Request) {
  try {
    // PLAY_4_LANDING_1 item 4a: a PDF, DOCX or EPUB source travels as base64 (a 25 MB file is about 34 MB of it).
    const input = await readWriteRequest(request, 36_000_000);
    const service = await ownerLibraryService();
    return publicJson(await service.execute(input));
  } catch (cause) {
    return errorResponse(ownerLibraryError(cause));
  }
}
