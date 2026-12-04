import { buildProxies } from "../../builders/proxies";
import { it, describe } from "node:test";
import assert from "node:assert/strict";
import type { ProxyNode } from "../../types/proxy";

function createProxies(): ProxyNode[] {
    return [
        {
            name: "HK01",
            udp: true,
        },
        {
            name: "SG01",
        },
        {
            name: "JP01",
            udp: false,
        },
    ] as ProxyNode[];
}

describe("buildProxies", () => {
    it("udp=0时强制关闭节点udp功能", () => {
        const proxies = buildProxies(createProxies(), 0);
        for (const proxy of proxies) {
            assert.strictEqual(proxy.udp, false);
        }
    });

    it("udp=1时保留节点原始配置,", () => {
        const proxies = buildProxies(createProxies(), 1);
        assert.strictEqual(proxies[0].udp, true);
        assert.strictEqual(proxies[1].udp, undefined);
        assert.strictEqual(proxies[2].udp, false);
    });

    it("udp=2时强制开启节点udp功能", () => {
        const proxies = buildProxies(createProxies(), 2);
        for (const proxy of proxies) {
            assert.strictEqual(proxy.udp, true);
        }
    });

    it("旧前置代理名称失去目标时回退到 DIRECT，且不修改输入", () => {
        const nodes = [{ name: "落地节点 A", "dialer-proxy": "前置代理" }];

        assert.equal(buildProxies(nodes, 2)[0]["dialer-proxy"], "DIRECT");
        assert.deepEqual(nodes, [{ name: "落地节点 A", "dialer-proxy": "前置代理" }]);
    });

    it("保留指向显式代理节点的 dialer-proxy", () => {
        const nodes = [
            { name: "前置代理" },
            { name: "落地节点 A", "dialer-proxy": "前置代理" },
            { name: "落地节点 B", "dialer-proxy": "落地节点 A" },
        ];

        assert.deepEqual(buildProxies(nodes, 1), nodes);
    });
});
