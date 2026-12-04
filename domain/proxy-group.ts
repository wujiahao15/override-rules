/**
 * 代理组构造工厂：集中处理「地区代理组类型 → 具体字段」的映射，
 * 以及各类固定结构代理组的字段顺序，避免散落在各处。
 */

import { SPEEDTEST_URL } from "../catalog/endpoints";
import type { GroupType } from "../types/args";
import type { ProxyGroup, ProxyGroupNodeSource, SelectProxyGroup } from "../types/proxy";

interface BuildGroupByTypeInput {
    name: string;
    icon: string;
    groupType: GroupType;
    nodeSource: ProxyGroupNodeSource;
}

/**
 * 保证节点来源非空：既没有显式 `proxies`、也没有启用 `include-all` 时，
 * 回退到 `DIRECT`，避免生成空代理组。
 */
function ensureNonEmptyNodeSource(nodeSource: ProxyGroupNodeSource): ProxyGroupNodeSource {
    if (nodeSource["include-all"]) return nodeSource;
    if (nodeSource.proxies && nodeSource.proxies.length > 0) return nodeSource;
    return { ...nodeSource, proxies: ["DIRECT"] };
}

/**
 * 根据地区代理组类型生成对应的代理组。
 * groupType：0=select，1=url-test，2=load-balance。
 */
export function buildGroupByType({
    name,
    icon,
    groupType,
    nodeSource,
}: BuildGroupByTypeInput): ProxyGroup {
    const source = ensureNonEmptyNodeSource(nodeSource);

    switch (groupType) {
        case 0:
            return { name, icon, type: "select", ...source };
        case 1:
            return {
                name,
                icon,
                type: "url-test",
                url: SPEEDTEST_URL,
                interval: 60,
                tolerance: 20,
                ...source,
            };
        case 2:
            return {
                name,
                icon,
                type: "load-balance",
                strategy: "sticky-sessions",
                url: SPEEDTEST_URL,
                interval: 60,
                tolerance: 20,
                ...source,
            };
    }
}

/** 构造一个手动选择的代理组。 */
export function selectGroup(
    name: string,
    icon: string,
    nodeSource: ProxyGroupNodeSource
): SelectProxyGroup {
    const source = ensureNonEmptyNodeSource(nodeSource);
    return {
        name,
        icon,
        type: "select",
        ...source,
        ...(source.proxies && { proxies: [...source.proxies] }),
    };
}
