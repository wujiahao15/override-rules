/**
 * 最终配置组装：将节点、代理组、规则、DNS、TUN、Geo 数据源及上游字段拼装为最终 `ClashConfig`。
 */

import { adblockAlternatives, ruleSets } from "../catalog/rule-sets";
import { PROXY_GROUPS } from "../catalog/group-names";
import { buildDns } from "./dns";
import { buildFullConfig } from "./full-config";
import { geoxUrl } from "./geox";
import { buildProxies } from "./proxies";
import { buildRules } from "./rules";
import { snifferConfig } from "./sniffer";
import { buildTunConfig } from "./tun";
import type { AdblockSource, FeatureFlags } from "../types/args";
import type { ClashConfig } from "../types/clash";
import type { NodeAnalysis, ProxyGroup } from "../types/proxy";

/** 组装最终配置所需的上下文数据。 */
export interface AssembleConfigInput {
    flags: FeatureFlags;
    nodes: NodeAnalysis;
    proxyGroups: ProxyGroup[];
}

/**
 * 将各部分拼装为最终配置。
 *
 * 上游 `hosts` 始终保留；`full=true` 时追加完整内核参数；
 * DNS 会按字段规则继承上游配置。
 * @param config - 上游订阅配置
 * @param input - 组装上下文
 */
export function assembleConfig(
    config: ClashConfig,
    { flags, nodes, proxyGroups }: AssembleConfigInput
): ClashConfig {
    const { ADBlock, AdditionalFilter, ...baseRuleSets } = ruleSets;
    type AdblockProvider =
        typeof ADBlock | (typeof adblockAlternatives)[keyof typeof adblockAlternatives];
    const providersBySource: Record<AdblockSource, AdblockProvider | undefined> = {
        0: undefined,
        1: adblockAlternatives[1],
        2: ADBlock,
        3: adblockAlternatives[3],
    };
    const adblockProvider = providersBySource[flags.adblockSource];
    // Mihomo 以逗号分隔规则字段，并去除字段首尾空白。
    const tailscaleTarget = nodes.tailscaleNodes.find(
        ({ name }) => name !== PROXY_GROUPS.GLOBAL && !name.includes(",") && name === name.trim()
    )?.name;

    return {
        proxies: buildProxies(nodes.allNodes, flags.forceUDP),
        ...(config.hosts !== undefined && { hosts: config.hosts }),
        ...(flags.fullConfig && buildFullConfig(flags)),
        "proxy-groups": proxyGroups,
        "rule-providers": {
            ...baseRuleSets,
            ...(adblockProvider && { ADBlock: adblockProvider, AdditionalFilter }),
        },
        rules: buildRules({
            quicEnabled: flags.quicEnabled,
            tailscaleTarget,
            adblockSource: flags.adblockSource,
        }),
        sniffer: snifferConfig,
        dns: buildDns({
            fakeIPEnabled: flags.fakeIPEnabled,
            ipv6Enabled: flags.ipv6Enabled,
            domesticDoH: flags.domesticDoH,
            upstreamDns: config.dns,
        }),
        tun: buildTunConfig(flags.tunEnabled, tailscaleTarget !== undefined),
        "geodata-mode": true,
        "geox-url": geoxUrl,
    };
}
