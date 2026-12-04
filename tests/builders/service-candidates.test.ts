import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { analyzeNodes } from "../../analysis/classify";
import { buildServiceCandidates } from "../../builders/selectors";

describe("buildServiceCandidates", () => {
    it("分组时先列地区组，再列普通节点和 DIRECT", () => {
        const nodes = analyzeNodes(
            [
                { name: "台湾01" },
                { name: "香港01" },
                { name: "自建节点" },
                { name: "Tailscale出口", type: "tailscale" },
            ],
            1
        );

        assert.deepEqual(buildServiceCandidates(nodes, false), {
            proxies: ["香港节点", "台湾节点", "台湾01", "香港01", "自建节点", "DIRECT"],
        });
    });

    it("展平时直接列出普通节点和 DIRECT", () => {
        const nodes = analyzeNodes(
            [{ name: "香港01" }, { name: "香港02" }, { name: "香港-Tailscale", type: "tailscale" }],
            2
        );

        assert.deepEqual(buildServiceCandidates(nodes, false), {
            proxies: ["香港01", "香港02", "DIRECT"],
        });
    });

    it("空订阅时可以选择 DIRECT", () => {
        const nodes = analyzeNodes([], 2);

        assert.deepEqual(buildServiceCandidates(nodes, false), { proxies: ["DIRECT"] });
    });

    it("分组且启用正则时，只显式引用地区组和 DIRECT", () => {
        const nodes = analyzeNodes(
            [{ name: "香港01" }, { name: "香港02" }, { name: "台湾01" }, { name: "台湾02" }],
            2
        );

        assert.deepEqual(buildServiceCandidates(nodes, true), {
            proxies: ["香港节点", "台湾节点", "DIRECT"],
            "include-all": true,
            "empty-fallback": "DIRECT",
        });
    });

    it("展平且启用正则时动态引入普通节点，空候选时回退到 DIRECT", () => {
        const nodes = analyzeNodes(
            [{ name: "香港01" }, { name: "Tailscale(A.1)", type: "tailscale" }],
            2
        );

        assert.deepEqual(buildServiceCandidates(nodes, true), {
            "include-all": true,
            "exclude-filter": "^(?:Tailscale\\(A\\.1\\))$",
            "empty-fallback": "DIRECT",
        });
    });
});
