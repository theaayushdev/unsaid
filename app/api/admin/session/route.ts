import { rateLimit, readBody, route, signInAdmin, signOutAdmin } from "@/lib/security";

export const POST = route(async (req) => {
  const { password } = await readBody(req);
  await rateLimit(req, "admin-login", 5, 900);
  await signInAdmin(password);
});

export const DELETE = route(async () => signOutAdmin());
