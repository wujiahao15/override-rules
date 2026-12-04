import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildGroupByType, selectGroup } from "../../domain/proxy-group";

describe("buildGroupByType", () => {
    it("groupType=0 生成 select 组", () => {
        const group = buildGroupByType({
            name: "香港节点",
            icon: "icon",
            groupType: 0,
            nodeSource: { proxies: ["a"] },
        });
        assert.equal(group.type, "select");
        assert.deepEqual(Object.keys(group), ["name", "icon", "type", "proxies"]);
    });

    it("groupType=1 生成 url-test 组", () => {
        const group = buildGroupByType({
            name: "香港节点",
            icon: "icon",
            groupType: 1,
            nodeSource: { proxies: ["a"] },
        });
        assert.equal(group.type, "url-test");
        // 键顺序决定了 YAML 输出顺序，必须稳定
        assert.deepEqual(Object.keys(group), [
            "name",
            "icon",
            "type",
            "url",
            "interval",
            "tolerance",
            "proxies",
        ]);
    });

    it("groupType=2 生成 load-balance 组", () => {
        const group = buildGroupByType({
            name: "香港节点",
            icon: "icon",
            groupType: 2,
            nodeSource: { proxies: ["a"] },
        });
        assert.equal(group.type, "load-balance");
        assert.equal(group.type === "load-balance" && group.strategy, "sticky-sessions");
    });

    it("正则模式下的 nodeSource 键顺序稳定", () => {
        const group = buildGroupByType({
            name: "香港节点",
            icon: "icon",
            groupType: 1,
            nodeSource: { "include-all": true, filter: "f", "exclude-filter": "e" },
        });
        assert.deepEqual(Object.keys(group), [
            "name",
            "icon",
            "type",
            "url",
            "interval",
            "tolerance",
            "include-all",
            "filter",
            "exclude-filter",
        ]);
    });

    it("空 nodeSource 回退到 DIRECT", () => {
        for (const groupType of [0, 1, 2] as const) {
            const group = buildGroupByType({
                name: "香港节点",
                icon: "icon",
                groupType,
                nodeSource: { proxies: [] },
            });
            assert.deepEqual(group.proxies, ["DIRECT"]);
        }
    });

    it("include-all 且无显式候选时不补 DIRECT", () => {
        const group = buildGroupByType({
            name: "香港节点",
            icon: "icon",
            groupType: 0,
            nodeSource: { "include-all": true },
        });
        assert.equal(group["include-all"], true);
        assert.equal(group.proxies, undefined);
    });
});

describe("selectGroup", () => {
    it("保留 include-all 和显式候选的键顺序", () => {
        assert.deepEqual(
            Object.keys(selectGroup("n", "i", { "include-all": true, proxies: ["a"] })),
            ["name", "icon", "type", "include-all", "proxies"]
        );
    });

    it("动态候选保留排除正则和空组兜底", () => {
        const group = selectGroup("n", "i", {
            "include-all": true,
            "exclude-filter": "^(?:Tailscale出口)$",
            "empty-fallback": "DIRECT",
        });

        assert.deepEqual(Object.keys(group), [
            "name",
            "icon",
            "type",
            "include-all",
            "exclude-filter",
            "empty-fallback",
        ]);
        assert.equal(group["exclude-filter"], "^(?:Tailscale出口)$");
        assert.equal(group["empty-fallback"], "DIRECT");
        assert.equal(group.proxies, undefined);
    });

    it("空候选回退到 DIRECT", () => {
        assert.deepEqual(selectGroup("n", "i", {}).proxies, ["DIRECT"]);
    });
});
