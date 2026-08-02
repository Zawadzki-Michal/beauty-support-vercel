import { getDeviceStatus } from "@/lib/phoneBridge";

export async function GET() {
  return Response.json(await getDeviceStatus());
}
