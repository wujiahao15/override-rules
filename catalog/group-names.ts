/**
 * 代理组的展示名称与命名辅助函数。
 */

/** 地区代理组名称的统一后缀，例如「香港」→「香港节点」。 */
const NODE_SUFFIX = "节点";

/** 服务策略组和内核内置的 GLOBAL。 */
export const PROXY_GROUPS = {
    AI_SERVICE: "AI服务",
    GOOGLE: "谷歌服务",
    GLOBAL: "GLOBAL",
} as const;

/**
 * 将纯地区名转换为带后缀的代理组名称。
 * @param country - 纯地区名（不含后缀），例如「香港」
 */
export function countryGroupName(country: string): string {
    return `${country}${NODE_SUFFIX}`;
}
