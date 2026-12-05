import { describe, expect, it } from "vitest";
import {
  deploymentConfig,
  shutdownAuthorized,
} from "../apps/api/src/deployment";

describe("deployment network boundaries", () => {
  it("defaults to local binds and accepts the external port of a loopback Docker publication", () => {
    const local = deploymentConfig({});
    expect(local.host).toBe("127.0.0.1");
    expect(local.hostAllowed("localhost:4100")).toBe(true);
    expect(local.originAllowed("http://127.0.0.1:4100", "127.0.0.1:4100")).toBe(
      true,
    );
    expect(local.originAllowed("http://localhost:5173", "localhost:4000")).toBe(
      true,
    );
    expect(local.hostAllowed("192.168.1.20:4000")).toBe(false);
    expect(() => deploymentConfig({ HOST: "0.0.0.0" })).toThrow(
      /explicitly enable/,
    );
    expect(
      deploymentConfig({ GAMEHUB_CONTAINER: "1", HOST: "0.0.0.0" }).hostAllowed(
        "192.168.1.20:4000",
      ),
    ).toBe(false);
  });

  it("accepts opted-in LAN and explicit HTTPS traffic with matching authorities", () => {
    const lan = deploymentConfig({
      GAMEHUB_LAN: "1",
      HOST: "0.0.0.0",
      GAMEHUB_PUBLIC_ORIGIN: "https://gamehub.example.internal",
    });
    expect(lan.hostAllowed("172.16.1.20:4010")).toBe(true);
    expect(lan.hostAllowed("172.32.1.20:4010")).toBe(false);
    expect(lan.hostAllowed("127.0.0.1@other.example")).toBe(false);
    expect(
      lan.originAllowed("http://192.168.1.12:4010", "192.168.1.12:4010"),
    ).toBe(true);
    expect(
      lan.originAllowed("http://192.168.1.12:4010", "192.168.1.13:4010"),
    ).toBe(false);
    expect(
      lan.originAllowed(
        "https://gamehub.example.internal",
        "gamehub.example.internal",
      ),
    ).toBe(true);
    expect(
      lan.originAllowed(
        "http://gamehub.example.internal",
        "gamehub.example.internal",
      ),
    ).toBe(false);
  });

  it("requires the launcher secret and a connection from the host for shutdown", () => {
    expect(shutdownAuthorized(undefined, "any", "127.0.0.1")).toBe(false);
    expect(shutdownAuthorized("abc", "wrong", "127.0.0.1")).toBe(false);
    expect(shutdownAuthorized("abc", "abc", "192.168.1.5", "192.168.1.6")).toBe(
      false,
    );
    expect(shutdownAuthorized("abc", "abc", "127.0.0.1")).toBe(true);
  });
});
