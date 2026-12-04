/**
 * 分流规则
 *
 * 规则中引用的规则集名称通过 `ruleSet()` 生成，受 `RuleSetKey` 类型约束，
 * 不会出现引用未注册规则集的静默错误。
 */

import { PROXY_GROUPS } from "../catalog/group-names";
import { ruleSet } from "../catalog/rule-sets";
import { isNotNull } from "../utils/primitives";
import type { AdblockSource } from "../types/args";

export interface BuildRulesInput {
    quicEnabled: boolean;
    tailscaleTarget?: string;
    adblockSource: AdblockSource;
}

/**
 * 构建最终的规则列表。
 * @param input.quicEnabled - 是否允许 QUIC（未启用时插入 UDP:443 拦截规则）
 * @param input.tailscaleTarget - 接收 Tailscale 流量的节点名称
 * @param input.adblockSource - 去广告规则来源（0=关闭，1=adrules.top，2=217heidai，3=AWAvenue）
 */
export function buildRules({
    quicEnabled,
    tailscaleTarget,
    adblockSource,
}: BuildRulesInput): string[] {
    return [
        !quicEnabled ? "AND,((DST-PORT,443),(NETWORK,UDP)),REJECT" : null,
        tailscaleTarget ? `IP-CIDR,100.64.0.0/10,${tailscaleTarget},no-resolve` : null,
        tailscaleTarget ? `IP-CIDR6,fd7a:115c:a1e0::/48,${tailscaleTarget},no-resolve` : null,
        tailscaleTarget ? `DOMAIN-SUFFIX,ts.net,${tailscaleTarget}` : null,
        "GEOIP,private,DIRECT,no-resolve",
        adblockSource > 0 ? ruleSet("ADBlock", "REJECT") : null,
        adblockSource > 0 ? ruleSet("AdditionalFilter", "REJECT") : null,
        "GEOSITE,alibaba,DIRECT",
        "DOMAIN-SUFFIX,qianwen.com,DIRECT",
        "DOMAIN-SUFFIX,qwen.ai,DIRECT",
        "GEOSITE,tencent,DIRECT",
        "GEOSITE,xiaohongshu,DIRECT",
        // 字节跳动域名集已包含抖音。
        "GEOSITE,bytedance,DIRECT",
        `GEOSITE,category-ai-!cn,${PROXY_GROUPS.AI_SERVICE}`,
        ruleSet("AIServices", PROXY_GROUPS.AI_SERVICE),
        ruleSet("SteamFix", "DIRECT"),
        "GEOSITE,google-play@cn,DIRECT",
        "GEOSITE,microsoft@cn,DIRECT",
        `GEOSITE,youtube,${PROXY_GROUPS.GOOGLE}`,
        `GEOSITE,google,${PROXY_GROUPS.GOOGLE}`,
        ruleSet("GFWList", PROXY_GROUPS.GLOBAL),
        "GEOIP,cn,DIRECT",
        `MATCH,${PROXY_GROUPS.GLOBAL}`,
    ].filter(isNotNull);
}
