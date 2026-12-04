import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { analyzeNodes } from "../../analysis/classify";
import type { ProxyNode } from "../../types/proxy";

const PROXIES: ProxyNode[] = [
    { name: "台湾01" },
    { name: "香港01" },
    { name: "香港 0.2x 大流量" },
    { name: "自建节点" },
    { name: "台湾-Tailscale", type: "tailscale" },
];

describe("analyzeNodes", () => {
    it("按名称归类普通节点，单独保留 Tailscale 节点", () => {
        const result = analyzeNodes(PROXIES, 1);

        assert.deepEqual(result.allNodes, PROXIES);
        assert.deepEqual(result.regularNodes, PROXIES.slice(0, 4));
        assert.deepEqual(result.tailscaleNodes, PROXIES.slice(4));
        assert.deepEqual(result.countryNodes, {
            台湾: PROXIES.slice(0, 1),
            香港: PROXIES.slice(1, 3),
        });
    });

    it("达标地区不足两个时展平，Tailscale 不计入阈值", () => {
        const result = analyzeNodes(PROXIES, 2);

        assert.deepEqual(result.groupedCountries, []);
        assert.deepEqual(result.regularNodes, PROXIES.slice(0, 4));
    });

    it("至少两个地区达标时按地区权重生成分组", () => {
        const result = analyzeNodes(PROXIES, 1);

        assert.deepEqual(result.groupedCountries, ["香港", "台湾"]);
    });

    it("未匹配到地区的普通节点仍可用", () => {
        const nodes = [{ name: "NodeA" }, { name: "NodeB" }];
        const result = analyzeNodes(nodes, 2);

        assert.deepEqual(result.groupedCountries, []);
        assert.deepEqual(result.regularNodes, nodes);
        assert.deepEqual(result.countryNodes, {});
    });

    it("丢弃无名称或空名称的节点", () => {
        const unnamed: ProxyNode = { name: "香港01" };
        Reflect.deleteProperty(unnamed, "name");
        const named = { name: "香港02" };

        const result = analyzeNodes([unnamed, { name: "", type: "tailscale" }, named], 1);

        assert.deepEqual(result.allNodes, [named]);
        assert.deepEqual(result.regularNodes, [named]);
        assert.deepEqual(result.tailscaleNodes, []);
    });
});
