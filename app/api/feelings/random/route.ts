import { getRandomFeeling } from "@/lib/feelings";
import { route } from "@/lib/security";

export const GET = route(async () => ({ feeling: await getRandomFeeling() }));
