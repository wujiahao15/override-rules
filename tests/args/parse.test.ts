import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildFeatureFlags } from "../../args/parse";
import { ARG_DEFAULTS } from "../../args/schema";

describe("buildFeatureFlags", () => {
    it("无参数时使用默认值", () => {
        const flags = buildFeatureFlags({});
        assert.equal(flags.groupType, ARG_DEFAULTS.groupType);
        assert.equal(flags.countryThreshold, ARG_DEFAULTS.countryThreshold);
        assert.equal(flags.ipv6Enabled, ARG_DEFAULTS.ipv6Enabled);
        assert.equal(flags.fullConfig, ARG_DEFAULTS.fullConfig);
        assert.equal(flags.keepAliveEnabled, ARG_DEFAULTS.keepAliveEnabled);
        assert.equal(flags.fakeIPEnabled, ARG_DEFAULTS.fakeIPEnabled);
        assert.equal(flags.domesticDoH, ARG_DEFAULTS.domesticDoH);
        assert.equal(flags.quicEnabled, ARG_DEFAULTS.quicEnabled);
        assert.equal(flags.regexFilter, ARG_DEFAULTS.regexFilter);
        assert.equal(flags.tunEnabled, ARG_DEFAULTS.tunEnabled);
        assert.equal(flags.adblockSource, ARG_DEFAULTS.adblockSource);
    });

    it("解析 grouptype 的合法取值", () => {
        assert.equal(buildFeatureFlags({ grouptype: "0" }).groupType, 0);
        assert.equal(buildFeatureFlags({ grouptype: "1" }).groupType, 1);
        assert.equal(buildFeatureFlags({ grouptype: "2" }).groupType, 2);
    });

    it("非法 grouptype 回退为默认值", () => {
        assert.equal(buildFeatureFlags({ grouptype: "9" }).groupType, ARG_DEFAULTS.groupType);
    });

    it("向后兼容 loadbalance", () => {
        assert.equal(buildFeatureFlags({ loadbalance: "true" }).groupType, 2);
        assert.equal(buildFeatureFlags({ loadbalance: "false" }).groupType, 1);
        // 显式 grouptype 优先于 loadbalance
        assert.equal(buildFeatureFlags({ loadbalance: "true", grouptype: "0" }).groupType, 0);
        assert.equal(buildFeatureFlags({ loadbalance: "false", grouptype: "2" }).groupType, 2);
        // grouptype 未指定或非法时才回退到 loadbalance
        assert.equal(buildFeatureFlags({ loadbalance: "true", grouptype: "9" }).groupType, 2);
    });

    it("fakeip 显式传 false 时关闭", () => {
        assert.equal(buildFeatureFlags({ fakeip: "false" }).fakeIPEnabled, false);
    });

    it("解析 DoH 地址并保留路径转义", () => {
        const endpoint = "https://resolver.example:8443/profile%20name/dns-query";

        assert.equal(buildFeatureFlags({ doh: ` ${endpoint} ` }).domesticDoH, endpoint);
        assert.equal(
            buildFeatureFlags({ doh: encodeURIComponent(endpoint) }).domesticDoH,
            endpoint
        );
        assert.equal(
            buildFeatureFlags({ doh: "https://[2001:db8::1]/dns-query" }).domesticDoH,
            "https://[2001:db8::1]/dns-query"
        );
    });

    it("不接受未加密、带片段或格式错误的 DoH 地址", () => {
        for (const doh of [
            "",
            "http://resolver.example/dns-query",
            "223.5.5.5",
            "https:///dns-query",
            "https://resolver.example:65536/dns-query",
            "https://user@resolver.example/dns-query",
            "https://resolver.example/dns-query#GLOBAL",
            "https://resolver.example/dns-query?profile=1",
            "https://resolver.example/dns-query%ZZ",
            "https%3A%2F%2Fresolver.example%ZZ",
        ]) {
            assert.equal(buildFeatureFlags({ doh }).domesticDoH, ARG_DEFAULTS.domesticDoH, doh);
        }
    });

    it("解析 adblock 的合法取值", () => {
        assert.equal(buildFeatureFlags({ adblock: "0" }).adblockSource, 0);
        assert.equal(buildFeatureFlags({ adblock: "1" }).adblockSource, 1);
        assert.equal(buildFeatureFlags({ adblock: "2" }).adblockSource, 2);
        assert.equal(buildFeatureFlags({ adblock: "3" }).adblockSource, 3);
    });

    it("非法 adblock 回退为默认值", () => {
        assert.equal(buildFeatureFlags({ adblock: "9" }).adblockSource, ARG_DEFAULTS.adblockSource);
        assert.equal(
            buildFeatureFlags({ adblock: "-1" }).adblockSource,
            ARG_DEFAULTS.adblockSource
        );
        assert.equal(
            buildFeatureFlags({ adblock: "abc" }).adblockSource,
            ARG_DEFAULTS.adblockSource
        );
    });

    it("解析 ForceUDP 的合法取值", () => {
        assert.equal(buildFeatureFlags({ udp: "0" }).forceUDP, 0);
        assert.equal(buildFeatureFlags({ udp: "1" }).forceUDP, 1);
        assert.equal(buildFeatureFlags({ udp: "2" }).forceUDP, 2);
    });

    it("非法 ForceUDP 回退为默认值", () => {
        assert.strictEqual(buildFeatureFlags({ udp: "9" }).forceUDP, ARG_DEFAULTS.forceUDP);
        assert.strictEqual(buildFeatureFlags({ udp: "-1" }).forceUDP, ARG_DEFAULTS.forceUDP);
        assert.strictEqual(buildFeatureFlags({ udp: "abc" }).forceUDP, ARG_DEFAULTS.forceUDP);
        assert.strictEqual(buildFeatureFlags({ udp: "1.01" }).forceUDP, ARG_DEFAULTS.forceUDP);
    });
});
