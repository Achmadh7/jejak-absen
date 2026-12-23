import { describe, expect, it } from "vitest";
import {
  isPrivateOrReservedIp,
  isSafeGatewayUrl,
} from "@/lib/server-attendance";

describe("SEC-04: WhatsApp gateway SSRF guards", () => {
  it("blocks private, loopback, link-local, CGNAT, multicast, and IPv6-mapped internal IPs", () => {
    const blocked = [
      "127.0.0.1",
      "127.255.255.254",
      "10.0.0.1",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "::1",
      "::",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "ff02::1",
    ];
    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), `expected ${ip} to be blocked`).toBe(
        true
      );
    }

    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("1.1.1.1")).toBe(false);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("blocks HTTP, localhost, credentials, IPv6 loopback, and non-canonical IPv4 URLs", () => {
    const blockedUrls = [
      "http://api.fonnte.com/send",
      "https://localhost/send",
      "https://foo.localhost/send",
      "https://internal.local/send",
      "https://user:pass@api.fonnte.com/send",
      "https://127.0.0.1/send",
      "https://169.254.169.254/latest/meta-data/",
      "https://[::1]/send",
      "https://[::ffff:127.0.0.1]/send",
      "https://[fe80::1]/send",
      "https://2130706433/send",
      "https://0x7f000001/send",
      "https://127.1/send",
    ];
    for (const url of blockedUrls) {
      expect(isSafeGatewayUrl(url), `expected ${url} to be blocked`).toBe(
        false
      );
    }

    expect(isSafeGatewayUrl("https://api.fonnte.com/send")).toBe(true);
    expect(isSafeGatewayUrl("")).toBe(true);
  });
});
