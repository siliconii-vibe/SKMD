import { loginRoute } from "@/server/login-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  return loginRoute(req, "cms");
}
