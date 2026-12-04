import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ARG_DEFAULTS } from "../../args/schema";
import { buildDns } from "../../builders/dns";
import { buildTunConfig } from "../../builders/tun";
import { DEFAULT_FALLBACK_DNS, DEFAULT_NAMESERVERS } from "../../catalog/dns";

const DEFAULT_DNS = { ipv6Enabled: false, domesticDoH: ARG_DEFAULTS.domesticDoH };

describe("buildDns", () => {
    it("fake-ip 模式包含 fake-ip-filter", () => {
        const dns = buildDns({ ...DEFAULT_DNS, fakeIPEnabled: true });
        assert.equal(dns["enhanced-mode"], "fake-ip");
        assert.ok(Array.isArray(dns["fake-ip-filter"]));
        assert.ok(dns["fake-ip-filter"]?.length);
    });

    it("redir-host 模式不含 fake-ip-filter", () => {
        const dns = buildDns({ ...DEFAULT_DNS, fakeIPEnabled: false });
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns["fake-ip-filter"], undefined);
    });

    it("两个 DNS 模式均为国内域名和 DIRECT 出口使用指定的 DoH", () => {
        const domesticDoH = "https://resolver.example/dns-query";
        for (const fakeIPEnabled of [true, false]) {
            const dns = buildDns({ fakeIPEnabled, ipv6Enabled: false, domesticDoH });

            assert.deepEqual(dns["nameserver-policy"], { "geosite:cn": domesticDoH });
            assert.deepEqual(dns["direct-nameserver"], [domesticDoH]);
            assert.deepEqual(dns.nameserver, DEFAULT_NAMESERVERS);
            assert.deepEqual(dns.fallback, DEFAULT_FALLBACK_DNS);
        }
    });

    it("保留上游其他域名策略和 fake-ip-filter，国内策略使用脚本参数", () => {
        const dns = buildDns({
            ...DEFAULT_DNS,
            fakeIPEnabled: true,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "fake-ip",
                nameserver: [],
                fallback: [],
                "nameserver-policy": { "geosite:cn": ["223.5.5.5"], "+.example.org": "system" },
                "fake-ip-filter": ["+.example.org"],
            },
        });
        assert.deepEqual(Object.entries(dns["nameserver-policy"] ?? {}), [
            ["+.example.org", "system"],
            ["geosite:cn", DEFAULT_DNS.domesticDoH],
        ]);
        assert.ok(dns["fake-ip-filter"]?.includes("+.example.org"));
    });

    it("继承上游 proxy-server-nameserver 并去重", () => {
        const dns = buildDns({
            ...DEFAULT_DNS,
            fakeIPEnabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                nameserver: [],
                fallback: [],
                "proxy-server-nameserver": [
                    "223.5.5.5",
                    "223.5.5.5",
                    "https://dns.example/dns-query",
                ],
            },
        });

        assert.deepEqual(dns["proxy-server-nameserver"], [
            "223.5.5.5",
            "https://dns.example/dns-query",
        ]);
    });

    it("继承上游 listen，保证本地 proxy-server-nameserver 可用", () => {
        const dns = buildDns({
            ...DEFAULT_DNS,
            fakeIPEnabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                listen: "0.0.0.0:1053",
                nameserver: [],
                fallback: [],
                "proxy-server-nameserver": ["127.0.0.1:1053"],
            },
        });

        assert.equal(dns.listen, "0.0.0.0:1053");
    });

    it("忽略格式错误或为空的上游 listen", () => {
        const dns = buildDns({
            ...DEFAULT_DNS,
            fakeIPEnabled: false,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "redir-host",
                listen: "",
                nameserver: [],
                fallback: [],
            },
        });

        assert.equal(dns.listen, undefined);
    });

    it("脚本控制字段优先级高于上游", () => {
        const dns = buildDns({
            ...DEFAULT_DNS,
            fakeIPEnabled: false,
            ipv6Enabled: true,
            upstreamDns: {
                enable: true,
                ipv6: false,
                "prefer-h3": true,
                "enhanced-mode": "fake-ip",
                nameserver: [],
                fallback: [],
                "direct-nameserver": ["119.29.29.29"],
            },
        });
        assert.equal(dns["enhanced-mode"], "redir-host");
        assert.equal(dns.ipv6, true);
        assert.deepEqual(dns["direct-nameserver"], [DEFAULT_DNS.domesticDoH]);
    });
});

describe("buildTunConfig", () => {
    it("无 Tailscale 时排除 Tailscale 地址段", () => {
        const tun = buildTunConfig(true, false);
        assert.deepEqual(tun["route-exclude-address"], [
            "100.64.0.0/10",
            "fd7a:115c:a1e0::/48",
            "192.168.0.0/16",
        ]);
    });

    it("有 Tailscale 时不排除 Tailscale 地址段", () => {
        const tun = buildTunConfig(true, true);
        assert.deepEqual(tun["route-exclude-address"], ["192.168.0.0/16"]);
    });

    it("保留设备名与 MTU", () => {
        const tun = buildTunConfig(false, false);
        assert.equal(tun.device, "mihomo");
        assert.equal(tun.mtu, 9000);
        assert.equal(tun.enable, false);
    });
});
