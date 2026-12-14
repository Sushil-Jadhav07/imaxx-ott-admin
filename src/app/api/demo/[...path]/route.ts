import { handleAdmin } from "@/server/demo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };
const run = async (req: Request, ctx: Ctx) => handleAdmin(req, (await ctx.params).path);
export { run as GET, run as POST, run as PUT, run as PATCH, run as DELETE };
