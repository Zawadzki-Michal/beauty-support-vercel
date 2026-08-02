import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const getDeviceStatus = vi.fn();
vi.mock("@/lib/phoneBridge", () => ({
  getDeviceStatus: () => getDeviceStatus(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/sms-gateway/status", () => {
  it("returns the device status as-is when configured and online", async () => {
    getDeviceStatus.mockResolvedValueOnce({ configured: true, online: true, lastSeen: "2026-01-05T10:00:00.000Z" });
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ configured: true, online: true, lastSeen: "2026-01-05T10:00:00.000Z" });
  });

  it("returns not-configured status when the gateway env vars are missing", async () => {
    getDeviceStatus.mockResolvedValueOnce({ configured: false, online: false, lastSeen: null });
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ configured: false, online: false, lastSeen: null });
  });
});
