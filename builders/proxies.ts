import type { ProxyNode } from "../types/proxy";
import type { ForceUDP } from "../types/args";

const LEGACY_DIALER = "前置代理";

export function buildProxies(nodes: ProxyNode[], forceUDP: ForceUDP): ProxyNode[] {
    const hasNamedDialer = nodes.some((node) => node.name === LEGACY_DIALER);

    return nodes.map((node) => {
        const proxy = { ...node };
        if (forceUDP !== 1) proxy.udp = forceUDP === 2;

        // 旧前置代理组默认选用 DIRECT。保留指向实际节点的同名拨号配置。
        if (!hasNamedDialer && proxy["dialer-proxy"] === LEGACY_DIALER) {
            proxy["dialer-proxy"] = "DIRECT";
        }
        return proxy;
    });
}
