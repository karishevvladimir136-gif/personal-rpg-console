import { redirect } from "next/navigation";
import { isConfigured } from "@/lib/server/auth";
import { SetupRequired } from "@/components/owner-access";
export const dynamic = "force-dynamic";
// The same four names as SUPABASE_SETUP.md step 5 and .env.example (PLAY_PACKAGE_1 decision 1); kept on the server
// side so the client bundle never names the service-role key.
const REQUIRED_NAMES = "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, RPG_OWNER_USER_ID";
export default function Page() {
  if (isConfigured()) redirect("/login");
  return <SetupRequired requiredNames={REQUIRED_NAMES} />;
}
