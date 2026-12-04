import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildRules } from "../../builders/rules";
import { ruleSets } from "../../catalog/rule-sets";

describe("buildRules", () => {
    it("未启用 quic 时插入 UDP 443 拦截规则", () => {
        const rules = buildRules({ quicEnabled: false, adblockSource: 0 });
        assert.equal(rules[0], "AND,((DST-PORT,443),(NETWORK,UDP)),REJECT");
    });

    it("启用 quic 时不插入拦截规则", () => {
        const rules = buildRules({ quicEnabled: true, adblockSource: 0 });
        assert.ok(!rules.some((rule) => rule.startsWith("AND,")));
    });

    it("Tailscale 流量直接走对应节点", () => {
        const rules = buildRules({
            quicEnabled: true,
            tailscaleTarget: "Tailscale出口",
            adblockSource: 0,
        });
        assert.deepEqual(rules.slice(0, 4), [
            "IP-CIDR,100.64.0.0/10,Tailscale出口,no-resolve",
            "IP-CIDR6,fd7a:115c:a1e0::/48,Tailscale出口,no-resolve",
            "DOMAIN-SUFFIX,ts.net,Tailscale出口",
            "GEOIP,private,DIRECT,no-resolve",
        ]);
    });

    it("Tailscale 不存在时不生成对应分流规则", () => {
        const rules = buildRules({ quicEnabled: true, adblockSource: 0 });
        const tailscaleRanges = /100\.64\.0\.0\/10|fd7a:115c:a1e0::\/48|ts\.net/;
        assert.ok(!rules.some((rule) => tailscaleRanges.test(rule)));
    });

    it("已注册的规则集均被引用", () => {
        const rules = buildRules({ quicEnabled: true, adblockSource: 2 });
        const keys = rules
            .filter((rule) => rule.startsWith("RULE-SET,"))
            .map((rule) => rule.split(",")[1]);
        assert.deepEqual(keys.toSorted(), Object.keys(ruleSets).toSorted());
    });

    it("按顺序匹配 AI、谷歌和直连规则，其余流量交给 GLOBAL", () => {
        const rules = buildRules({ quicEnabled: true, adblockSource: 0 });
        assert.deepEqual(rules, [
            "GEOIP,private,DIRECT,no-resolve",
            "GEOSITE,alibaba,DIRECT",
            "DOMAIN-SUFFIX,qianwen.com,DIRECT",
            "DOMAIN-SUFFIX,qwen.ai,DIRECT",
            "GEOSITE,tencent,DIRECT",
            "GEOSITE,xiaohongshu,DIRECT",
            "GEOSITE,bytedance,DIRECT",
            "GEOSITE,category-ai-!cn,AI服务",
            "RULE-SET,AIServices,AI服务",
            "RULE-SET,SteamFix,DIRECT",
            "GEOSITE,google-play@cn,DIRECT",
            "GEOSITE,microsoft@cn,DIRECT",
            "GEOSITE,youtube,谷歌服务",
            "GEOSITE,google,谷歌服务",
            "RULE-SET,GFWList,GLOBAL",
            "GEOIP,cn,DIRECT",
            "MATCH,GLOBAL",
        ]);
    });

    it("adblock=0 时不包含任何广告拦截规则", () => {
        const rules = buildRules({ quicEnabled: true, adblockSource: 0 });
        assert.ok(!rules.some((rule) => rule.endsWith(",REJECT")));
    });

    it("adblock>0 时统一引用 ADBlock 与 AdditionalFilter", () => {
        for (const adblockSource of [1, 2, 3] as const) {
            const rules = buildRules({ quicEnabled: true, adblockSource });
            assert.ok(rules.includes("RULE-SET,ADBlock,REJECT"));
            assert.ok(rules.includes("RULE-SET,AdditionalFilter,REJECT"));
            assert.ok(
                rules.indexOf("RULE-SET,AdditionalFilter,REJECT") <
                    rules.indexOf("GEOSITE,alibaba,DIRECT")
            );
        }
    });
});
