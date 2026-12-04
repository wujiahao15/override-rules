import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildFeatureFlags } from "../../args/parse";
import { analyzeNodes } from "../../analysis/classify";
import { buildServiceCandidates } from "../../builders/selectors";
import { assembleConfig } from "../../builders/config";
import { buildProxyGroups } from "../../builders/proxy-groups";
import { PROXY_GROUPS } from "../../catalog/group-names";
import { ruleSets } from "../../catalog/rule-sets";
import type { ClashConfig } from "../../types/clash";
import type { ScriptArgs } from "../../types/args";

function run(args: ScriptArgs, config: ClashConfig): ClashConfig {
    const flags = buildFeatureFlags(args);
    const nodes = analyzeNodes(config.proxies ?? [], flags.countryThreshold);
    const serviceCandidates = buildServiceCandidates(nodes, flags.regexFilter);
    const proxyGroups = buildProxyGroups({ flags, nodes, serviceCandidates });
    return assembleConfig(config, { flags, nodes, proxyGroups });
}

const CONFIG: ClashConfig = {
    proxies: [{ name: "香港01" }, { name: "香港02" }, { name: "美国01" }, { name: "美国02" }],
    hosts: { "example.com": ["1.2.3.4"] },
};

describe("assembleConfig", () => {
    it("只生成谷歌、AI 和达标地区组", () => {
        const result = run({}, CONFIG);
        const groups = result["proxy-groups"] ?? [];

        assert.deepEqual(
            groups.map((group) => group.name),
            [PROXY_GROUPS.AI_SERVICE, PROXY_GROUPS.GOOGLE, "香港节点", "美国节点"]
        );
        assert.deepEqual(groups[0].proxies, [
            "香港节点",
            "美国节点",
            "香港01",
            "香港02",
            "美国01",
            "美国02",
            "DIRECT",
        ]);
        assert.deepEqual(groups[0].proxies, groups[1].proxies);
        assert.notEqual(groups[0].proxies, groups[1].proxies);
        assert.equal(groups[0].type, "select");
        assert.equal(groups[1].type, "select");
        assert.equal(groups[2].type, "url-test");
        assert.deepEqual(groups[2].proxies, ["香港01", "香港02"]);
    });

    it("保留上游 proxies 与 hosts", () => {
        const result = run({}, CONFIG);
        assert.deepEqual(result.proxies, CONFIG.proxies);
        assert.deepEqual(result.hosts, CONFIG.hosts);
    });

    it("丢弃无名称节点并将单个达标地区展平", () => {
        const result = run({}, { proxies: [{ name: "" }, { name: "香港01" }, { name: "香港02" }] });
        const groups = result["proxy-groups"] ?? [];

        assert.deepEqual(result.proxies, [{ name: "香港01" }, { name: "香港02" }]);
        assert.deepEqual(
            groups.map((group) => group.name),
            [PROXY_GROUPS.AI_SERVICE, PROXY_GROUPS.GOOGLE]
        );
        for (const group of groups) {
            assert.deepEqual(group.proxies, ["香港01", "香港02", "DIRECT"]);
        }
    });

    it("空订阅时两组均可直连", () => {
        const result = run({}, { proxies: [] });
        for (const group of result["proxy-groups"] ?? []) {
            assert.deepEqual(group.proxies, ["DIRECT"]);
        }
    });

    it("无上游 hosts 时不输出 hosts 字段", () => {
        const result = run({}, { proxies: [{ name: "香港01" }] });
        assert.ok(!("hosts" in result));
    });

    it("full=true 时追加完整内核参数", () => {
        const result = run({ full: "true" }, CONFIG);
        assert.equal(result["mixed-port"], 7890);
        assert.equal(result["external-controller"], ":9999");
        assert.equal(result.mode, "rule");
    });

    it("full 默认关闭", () => {
        const result = run({}, CONFIG);
        assert.equal(result["mixed-port"], undefined);
    });

    it("将 doh 参数传给最终 DNS 配置", () => {
        const doh = "https://resolver.example/dns-query";
        const result = run({ doh, fakeip: "false" }, CONFIG);

        assert.equal(result.dns?.["enhanced-mode"], "redir-host");
        assert.equal(result.dns?.["nameserver-policy"]?.["geosite:cn"], doh);
        assert.deepEqual(result.dns?.["direct-nameserver"], [doh]);
    });

    it("Tailscale 规则直接引用节点，服务组和地区组排除该节点", () => {
        const result = run(
            { regex: "true" },
            {
                proxies: [
                    ...(CONFIG.proxies ?? []),
                    { name: "Tailscale,备用", type: "tailscale" },
                    { name: "Tailscale 香港", type: "tailscale" },
                ],
            }
        );
        const groups = result["proxy-groups"] ?? [];
        const excludeFilter = "^(?:Tailscale,备用|Tailscale 香港)$";

        assert.equal(groups.length, 4);
        assert.equal(groups[0]["include-all"], true);
        assert.equal(groups[0]["exclude-filter"], excludeFilter);
        assert.deepEqual(groups[0].proxies, ["香港节点", "美国节点", "DIRECT"]);
        assert.equal(groups[2]["exclude-filter"], excludeFilter);
        assert.ok(result.rules?.includes("DOMAIN-SUFFIX,ts.net,Tailscale 香港"));
        assert.ok(!result.tun?.["route-exclude-address"]?.includes("100.64.0.0/10"));
    });

    it("无可用于规则的 Tailscale 节点名时保留 TUN 路由排除", () => {
        const result = run({}, { proxies: [{ name: "Tailscale,出口", type: "tailscale" }] });

        assert.ok(!result.rules?.some((rule) => rule.startsWith("DOMAIN-SUFFIX,ts.net,")));
        assert.ok(result.tun?.["route-exclude-address"]?.includes("100.64.0.0/10"));
    });

    it("保留 AI 规则集与 Geo 数据源", () => {
        const result = run({}, CONFIG);
        assert.equal(result["rule-providers"]?.AIServices, ruleSets.AIServices);
        assert.equal(result["geodata-mode"], true);
        assert.ok(result["geox-url"]?.geoip);
    });

    it("adblock=0 时 rule-providers 不包含广告规则集", () => {
        const result = run({ adblock: "0" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.ok(!("ADBlock" in providers));
        assert.ok(!("AdditionalFilter" in providers));
    });

    it("adblock=1 时 ADBlock 指向 adrules.top", () => {
        const result = run({ adblock: "1" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.equal(providers.ADBlock?.url, "https://adrules.top/adrules-mihomo.mrs");
        assert.equal(providers.ADBlock?.format, "mrs");
        assert.ok("AdditionalFilter" in providers);
    });

    it("adblock=2 时 ADBlock 使用 217heidai 规则集", () => {
        const result = run({ adblock: "2" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.equal(providers.ADBlock, ruleSets.ADBlock);
        assert.ok("AdditionalFilter" in providers);
    });

    it("adblock=3 时 ADBlock 指向 AWAvenue", () => {
        const result = run({ adblock: "3" }, CONFIG);
        const providers = result["rule-providers"] ?? {};
        assert.match(providers.ADBlock?.url ?? "", /AWAvenue-Ads-Rule/);
        assert.equal(providers.ADBlock?.format, "mrs");
        assert.ok("AdditionalFilter" in providers);
    });
});
