/**
 * 代理节点、代理组与节点分类结果相关的类型定义。
 */

import type { FeatureFlags } from "./args";

/** 上游订阅中的一个代理节点。除 name 外的字段均透传，故使用索引签名。 */
export interface ProxyNode {
    name: string;
    type?: string;
    server?: string;
    port?: number;
    udp?: boolean;
    [key: string]: unknown;
}

type LoadBalanceStrategy = "sticky-sessions" | "consistent-hashing" | "round-robin";

/** 所有代理组共有的字段。 */
interface BaseProxyGroup {
    name: string;
    icon?: string;
    proxies?: string[];
    "include-all"?: boolean;
    "empty-fallback"?: string;
    filter?: string;
    "exclude-filter"?: string;
}

export interface SelectProxyGroup extends BaseProxyGroup {
    type: "select";
}

interface UrlTestProxyGroup extends BaseProxyGroup {
    type: "url-test";
    url: string;
    interval: number;
    tolerance: number;
}

interface LoadBalanceProxyGroup extends BaseProxyGroup {
    type: "load-balance";
    url: string;
    interval: number;
    tolerance: number;
    strategy: LoadBalanceStrategy;
}

export type ProxyGroup = SelectProxyGroup | UrlTestProxyGroup | LoadBalanceProxyGroup;

/**
 * 国家/地区元数据：
 * - `pattern` 用于匹配节点名称中的地理位置关键字；
 * - `icon`、`weight` 用于代理组的展示与排序；
 * - `excludePattern` 用于排除误匹配的节点（如“美属”“法属”）。
 */
export interface CountryMeta {
    weight?: number;
    pattern: string;
    icon: string;
    excludePattern?: string;
}

/**
 * 节点来源：既可显式枚举 `proxies`，也可通过 `include-all` + `filter` 动态筛选。
 * 与 `BaseProxyGroup` 共用同一组字段，避免工厂与构建层各自定义。
 */
export type ProxyGroupNodeSource = Pick<
    BaseProxyGroup,
    "proxies" | "include-all" | "empty-fallback" | "filter" | "exclude-filter"
>;

/** 节点经过多维度分类后的结果，是配置构建阶段的唯一节点数据来源。 */
export interface NodeAnalysis {
    /** 全部有效节点。 */
    allNodes: ProxyNode[];
    /** 可进入常规候选列表的节点（已排除 Tailscale）。 */
    regularNodes: ProxyNode[];
    /** 地区名（不含后缀）→ 节点数组。 */
    countryNodes: Record<string, ProxyNode[]>;
    /** 会生成地区组的地区名（不含后缀）。 */
    groupedCountries: string[];
    /** `type: "tailscale"` 的节点。 */
    tailscaleNodes: ProxyNode[];
}

/** 代理组构建阶段共享的上下文。 */
export interface GroupBuildContext {
    flags: FeatureFlags;
    nodes: NodeAnalysis;
    serviceCandidates: ProxyGroupNodeSource;
}
