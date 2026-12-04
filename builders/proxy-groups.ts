import { countriesMeta } from "../catalog/countries";
import { countryGroupName } from "../catalog/group-names";
import { serviceGroups } from "../catalog/service-groups";
import { buildGroupByType, selectGroup } from "../domain/proxy-group";
import { buildNodeExcludeFilter, combineExcludeFilters } from "../utils/regex";
import type { GroupBuildContext, ProxyGroup, ProxyGroupNodeSource } from "../types/proxy";

/** 按服务组、地区组的顺序组装代理组。 */
export function buildProxyGroups({
    flags,
    nodes,
    serviceCandidates,
}: GroupBuildContext): ProxyGroup[] {
    const services = serviceGroups.map(({ name, icon }) =>
        selectGroup(name, icon, serviceCandidates)
    );
    const tailscaleExcludeFilter = buildNodeExcludeFilter(nodes.tailscaleNodes);

    const regions = nodes.groupedCountries.map((country) => {
        const meta = countriesMeta[country];
        const excludeFilter = combineExcludeFilters(meta.excludePattern, tailscaleExcludeFilter);
        const nodeSource: ProxyGroupNodeSource = flags.regexFilter
            ? {
                  "include-all": true,
                  filter: meta.pattern,
                  ...(excludeFilter ? { "exclude-filter": excludeFilter } : {}),
              }
            : { proxies: nodes.countryNodes[country].map((node) => node.name) };

        return buildGroupByType({
            name: countryGroupName(country),
            icon: meta.icon,
            groupType: flags.groupType,
            nodeSource,
        });
    });

    return [...services, ...regions];
}
