import { countryGroupName } from "../catalog/group-names";
import { buildNodeExcludeFilter } from "../utils/regex";
import type { NodeAnalysis, ProxyGroupNodeSource } from "../types/proxy";

/** 谷歌与 AI 组使用同一套地区组和普通节点候选。 */
export function buildServiceCandidates(
    { groupedCountries, regularNodes, tailscaleNodes }: NodeAnalysis,
    regexFilter: boolean
): ProxyGroupNodeSource {
    const regions = groupedCountries.map(countryGroupName);

    if (!regexFilter) {
        return { proxies: [...regions, ...regularNodes.map((node) => node.name), "DIRECT"] };
    }

    const excludeFilter = buildNodeExcludeFilter(tailscaleNodes);
    return {
        "include-all": true,
        ...(excludeFilter ? { "exclude-filter": excludeFilter } : {}),
        "empty-fallback": "DIRECT",
        // 内核会将动态节点追加到显式候选之后。展平时让动态节点优先于直连。
        ...(regions.length > 0 ? { proxies: [...regions, "DIRECT"] } : {}),
    };
}
