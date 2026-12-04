import { PROXY_GROUPS } from "./group-names";
import { ICONS } from "./icons";

/** 服务代理组，按输出顺序排列。 */
export const serviceGroups = [
    { name: PROXY_GROUPS.AI_SERVICE, icon: ICONS.aiService },
    { name: PROXY_GROUPS.GOOGLE, icon: ICONS.google },
] as const;
