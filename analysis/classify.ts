/**
 * 筛选有效节点，并将普通代理按国家或地区归类。
 */

import { countryExcludeRegexMap, countryRegexMap } from "../catalog/countries";
import { getActiveCountryNames } from "./active-countries";
import type { NodeAnalysis, ProxyNode } from "../types/proxy";

/** 生成地区组所需的最少达标地区数；不足时展平到上层代理组。 */
const MIN_REGION_GROUPS = 2;

/**
 * 按 `countriesMeta` 中定义的地区归类节点，命中首个地区即停止，并排除误匹配。
 */
function collectCountries(nodes: ProxyNode[]): Record<string, ProxyNode[]> {
    const countryNodes = new Map<string, ProxyNode[]>();

    for (const node of nodes) {
        for (const [country, regex] of Object.entries(countryRegexMap)) {
            if (!regex.test(node.name)) continue;
            if (countryExcludeRegexMap[country]?.test(node.name)) continue;

            const bucket = countryNodes.get(country);
            if (bucket) {
                bucket.push(node);
            } else {
                countryNodes.set(country, [node]);
            }
            break;
        }
    }

    return Object.fromEntries(countryNodes);
}

/**
 * 对节点列表执行全部分类。
 * @param nodes - 上游订阅的节点列表（`config.proxies`）
 * @param threshold - 地区节点数量的最小阈值
 */
export function analyzeNodes(nodes: ProxyNode[], threshold: number): NodeAnalysis {
    // 上游配置未经校验；无名称或空名称的节点无法通过 Mihomo 启动检查，统一在此丢弃。
    const validNodes = nodes.filter(
        (node) => typeof node.name === "string" && node.name.length > 0
    );
    const regularNodes = validNodes.filter((node) => node.type !== "tailscale");
    const tailscaleNodes = validNodes.filter((node) => node.type === "tailscale");
    const countryNodes = collectCountries(regularNodes);
    const countryNames = getActiveCountryNames(countryNodes, threshold);

    return {
        allNodes: validNodes,
        regularNodes,
        countryNodes,
        groupedCountries: countryNames.length >= MIN_REGION_GROUPS ? countryNames : [],
        tailscaleNodes,
    };
}
