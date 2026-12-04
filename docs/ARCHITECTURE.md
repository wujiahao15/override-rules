# override-rules 架构文档

本项目为 Mihomo/Clash 生成订阅覆写配置。它对上游节点进行地区分类，生成「AI服务」「谷歌服务」和达标地区的代理组，并输出分流规则、DNS 及 TUN 配置。

源码采用「声明式数据 / 纯构建逻辑 / 组装入口」三层结构：`catalog/` 存放可独立修改的数据，`builders/` 存放不持有状态的纯函数，`main.ts` 只做流程编排。

---

## 数据流概览

整个覆写脚本的核心流程分为五个阶段：**输入** → **参数解析** → **节点分类** → **配置构建** → **最终组装**。

```mermaid
flowchart TD
    subgraph Input["1. 输入"]
        CP["config.proxies (ProxyNode[])"]
        UP["上游 hosts / dns"]
        RA["rawArgs (来自 $arguments)"]
    end

    subgraph Args["2. 参数解析 (args)"]
        RA --> BFF["buildFeatureFlags()"]
        BFF --> FF["FeatureFlags"]
    end

    subgraph Parser["3. 节点分类 (analysis)"]
        CP --> AN["analyzeNodes()"]
        AN --> NA["NodeAnalysis<br/>(regularNodes / countryNodes / tailscaleNodes)"]
    end

    subgraph Builders["4. 配置构建 (builders + catalog)"]
        NA --> BSC["buildServiceCandidates()"]
        NA --> BPG["buildProxyGroups()"]
        FF --> BPG
        FF --> BSC
        BSC --> SC["serviceCandidates"]
        SC --> BPG
        BPG --> PG["proxy-groups"]
    end

    subgraph Output["5. 最终组装 (main.ts + builders/config.ts)"]
        PG --> AC["assembleConfig()"]
        FF --> AC
        NA --> AC
        UP --> AC
        AC --> FINAL["ClashConfig"]
    end
```

### 各阶段职责

| 阶段 | 核心模块 | 职责 |
|------|----------|------|
| 输入 | — | 上游订阅传入的代理节点列表 (`config.proxies`)、可继承的 `hosts`/DNS 字段与用户提供的 URL 覆写参数 (`$arguments`) |
| 参数解析 | `args/` | 将原始字符串参数转换为类型安全的 `FeatureFlags` 对象；默认值集中在 `schema.ts` |
| 节点分类 | `analysis/` | 区分普通节点和 Tailscale 节点，按地区匹配规则与阈值确定地区组 |
| 配置构建 | `builders/` + `catalog/` | 构建服务组共享的候选列表，再生成 AI、谷歌和地区代理组 |
| 最终组装 | `main.ts` + `builders/config.ts` | 将原始节点、代理组、规则、Rule Provider、DNS、TUN、Geo 数据源及必要的上游字段拼装为最终 `ClashConfig` |

---

## 文件职责

| 文件 | 职责 | 关键导出 |
|------|------|----------|
| `main.ts` | 覆写脚本入口（banner、`globalThis.main` 契约、流程编排） | `main()` |
| `types/args.ts` | 参数与功能开关类型 | `ScriptArgs`, `FeatureFlags`, `GroupType` |
| `types/proxy.ts` | 代理节点、代理组、分类结果类型 | `ProxyNode`, `ProxyGroup`, `NodeAnalysis`, `GroupBuildContext` 等 |
| `types/clash.ts` | Clash 配置结构类型 | `ClashConfig`, `DnsConfig`, `TunConfig`, `SnifferConfig`, `RuleProvider` |
| `args/schema.ts` | URL 参数默认值的唯一来源 | `ARG_DEFAULTS` |
| `args/parse.ts` | URL 参数解析与默认值回填 | `buildFeatureFlags()` |
| `catalog/endpoints.ts` | CDN 与测速端点 | `CDN_URL`, `SPEEDTEST_URL` |
| `catalog/dns.ts` | DNS 默认服务器与 fake-ip 过滤域名 | `DEFAULT_NAMESERVERS`, `DEFAULT_FALLBACK_DNS`, `FAKE_IP_FILTER` |
| `catalog/icons.ts` | 代理组图标集中定义 | `ICONS` |
| `catalog/group-names.ts` | 代理组名称与命名辅助 | `PROXY_GROUPS`, `NODE_SUFFIX`, `countryGroupName()` |
| `catalog/countries.ts` | 国家/地区元数据；派生匹配正则 | `countriesMeta`, `countryRegexMap`, `countryExcludeRegexMap` |
| `catalog/service-groups.ts` | 服务代理组的声明式目录 | `serviceGroups` |
| `catalog/rule-sets.ts` | Rule Provider 注册表（强类型键） | `ruleSets`, `RuleSetKey`, `ruleSet()` |
| `analysis/classify.ts` | 地区和 Tailscale 节点分类 | `analyzeNodes()` |
| `analysis/active-countries.ts` | 地区阈值过滤与权重排序 | `getActiveCountryNames()` |
| `domain/proxy-group.ts` | 代理组构造工厂（字段顺序与空候选兜底集中管理） | `buildGroupByType()`, `selectGroup()` |
| `builders/selectors.ts` | 服务组的共享候选列表 | `buildServiceCandidates()` |
| `builders/proxy-groups.ts` | 服务组和地区组组装 | `buildProxyGroups()` |
| `builders/proxies.ts` | 重写节点的 `udp` 字段及旧版「前置代理」引用 | `buildProxies()` |
| `builders/rules.ts` | 路由规则构建 | `buildRules()` |
| `builders/rule-set` 引用 | 规则集名称受 `RuleSetKey` 约束，改名可编译期报错 | — |
| `builders/dns.ts` | DNS 核心配置生成与上游字段合并 | `buildDns()` |
| `builders/sniffer.ts` | 域名嗅探配置 | `snifferConfig` |
| `builders/tun.ts` | TUN 模式配置 | `buildTunConfig()` |
| `builders/full-config.ts` | `full=true` 时追加的完整内核参数 | `buildFullConfig()` |
| `builders/geox.ts` | GeoIP/GeoSite/MMDB/ASN 数据源地址 | `geoxUrl` |
| `builders/config.ts` | 最终配置组装及选择 Tailscale 分流目标 | `assembleConfig()` |
| `utils/primitives.ts` | 通用工具函数 | `parseBool()`, `parseNumber()`, `isNotNull()` |
| `utils/regex.ts` | 构建和合并节点排除正则 | `buildNodeExcludeFilter()`, `combineExcludeFilters()` |
| `scripts/yaml_generator/generator.ts` | 静态 YAML 覆写文件生成器 | 穷举参数组合，生成 `yamls/` 目录下的 768 个 YAML 配置文件；支持 `LIMIT_COMBOS` 限制生成数量 |
| `tests/` | 轻量单元测试（`node --import tsx --test`） | 覆盖参数解析、节点分类、代理组构造、规则/DNS/TUN、最终组装 |

---

## 设计决策

### 模块化与「改一处不影响别处」

- **声明式数据与逻辑分离**：新增/调整一个服务代理组，只需在 `catalog/service-groups.ts` 增加一条记录，无需改动组装逻辑；调整图标只需改 `catalog/icons.ts`；调整参数默认值只需改 `args/schema.ts`。
- **规则集强类型**：`rules.ts` 中所有 `RULE-SET` 引用都通过 `ruleSet(key, target)` 生成，`key` 受 `RuleSetKey` 约束，规则集改名或拼写错误会在编译期报错。
- **字段顺序集中管理**：代理组的键插入顺序决定 YAML 输出顺序，因此各类代理组的字段顺序统一由 `domain/proxy-group.ts` 的工厂函数保证，测试中亦有断言锁定。
- **空代理组兜底集中管理**：`domain/proxy-group.ts` 在既无显式 `proxies` 又未启用 `include-all` 时统一补入 `DIRECT`。展平服务组使用 `include-all` 时，将 `empty-fallback: DIRECT` 交给内核处理。
- **类型按域拆分**：`types/args.ts`、`types/proxy.ts`、`types/clash.ts` 各自独立，避免单文件成为全局改动的耦合点。

### 节点分类与代理组

`analyzeNodes()` 丢弃无名称节点，并将 `type: "tailscale"` 的节点与普通节点分开。普通节点按 `countriesMeta` 中的正则匹配及排除规则归入地区。`getActiveCountryNames()` 按 `threshold` 过滤并按地区权重排序。

至少有两个达标地区时，`NodeAnalysis.groupedCountries` 记录这些地区，构建层为每个地区生成 `${地区}节点` 组。达标地区不足两个时，该列表为空，服务组直接提供普通节点。

`buildServiceCandidates()` 为「AI服务」和「谷歌服务」构建同一套候选。分组模式下候选包含地区组。`regex=false` 时枚举普通节点并提供 `DIRECT`；`regex=true` 时用 `include-all` 动态引入节点，展平模式下用 `empty-fallback: DIRECT` 处理空组。

### 分流规则

启用去广告时，`ADBlock` 与 `AdditionalFilter` 在服务分流前拦截命中的流量。`alibaba`、`tencent`、`xiaohongshu` 和 `bytedance` GeoSite 规则随后将这些平台的流量送往 `DIRECT`。`bytedance` 包含抖音等相关服务，千问另用 `qianwen.com` 和 `qwen.ai` 的域名后缀匹配。[字节跳动域名集](https://github.com/v2fly/domain-list-community/blob/master/data/bytedance)

其后匹配境外 AI 域名和补充 AI 规则集，再将 Google 和 YouTube 流量分配给「谷歌服务」。Google Play 国内 CDN 在谷歌通用规则之前直连。

GFWList 与 `MATCH` 规则使用 Mihomo 自动创建的内置 `GLOBAL`。内置组初次使用时选中 `DIRECT`，用户可通过客户端选择其他候选。[Mihomo 内置代理组说明](https://wiki.metacubex.one/config/proxy-groups/built-in/#global)

### 链式代理

`buildProxies()` 保留指向实际节点的 `dialer-proxy`。如果节点引用旧版生成的「前置代理」而订阅中没有同名节点，输出配置将该引用改为 `DIRECT`。

### Tailscale 集成

服务组和地区组都排除已识别的 Tailscale 节点。正则模式下用 `exclude-filter` 记录需要排除的节点名。

组装阶段选取首个名称可写入规则的 Tailscale 节点，跳过保留名称 `GLOBAL`、含逗号或首尾含空白的名称。找到目标时，`100.64.0.0/10`、`fd7a:115c:a1e0::/48` 和 `ts.net` 的分流规则直接引用该节点，TUN 接管这两段地址。没有可用目标时，TUN 将这两段地址加入路由排除列表。

### 数据流

- **分类结果即唯一数据源**：`analyzeNodes()` 一次性返回 `NodeAnalysis`，后续构建阶段不再回读 `config.proxies`，保证判定依据可追溯。
- **`NODE_SUFFIX` 仅在展示层添加**：`"节点"` 后缀（如「香港」→「香港节点」）在 `buildServiceCandidates()` 与 `buildProxyGroups()` 中通过 `countryGroupName()` 拼接。
- **Tailscale 目标复用**：`assembleConfig()` 根据同一个目标节点生成分流规则和 TUN 地址段排除列表。
- **节点字段重写仅在组装层**：`assembleConfig()` 通过 `buildProxies()` 改写输出节点的 UDP 参数及旧版前置代理引用。

### args 的默认值

所有 URL 参数都有明确的默认值，集中在 `args/schema.ts` 的 `ARG_DEFAULTS`，由 `buildFeatureFlags()` 解析并回填。当前默认值包括：

- `grouptype=1`（`url-test`）；若未指定 `grouptype`，仍兼容旧的 `loadbalance` 参数；
- `fakeip=true`；
- `doh` 默认为 `https://dns.alidns.com/dns-query`；
- `threshold=2`，少于两个节点的地区不会生成地区组；过滤后不足 2 个地区时整体展平；
- `adblock=3`（AWAvenue 去广告规则）；
- `udp=1`（保持节点 `udp` 字段原样，不注入也不改写）；
- `ipv6`、`full`、`keepalive`、`quic`、`regex`、`tun` 默认关闭。

布尔参数接受 `true`/`false` 和 `1`/`0` 形式；`grouptype`、`adblock`、`udp` 为多态数字参数，在 `parse.ts` 中做白名单校验，非法值回退默认值。

`doh` 接受单个绝对 HTTPS 地址，可指定端口和路径。缺失、地址无效或包含凭据、查询、片段时回退默认值。解析阶段去除首尾空白，兼容按整个参数值编码的地址以及 SubStore 已解码的地址，并保留路径的转义字符。

### 上游配置继承

脚本不会无条件覆盖上游配置的全部字段：

- 始终保留上游 `hosts`；
- 在生成 DNS 配置后，合并上游的 `nameserver-policy`、`proxy-server-nameserver-policy`、`proxy-server-nameserver` 和 `fake-ip-filter`（列表字段会去重）；
- 脚本生成的 DNS 核心设置（如增强模式、IPv6 开关和默认 DNS 列表）保持优先级。

这样既能维持脚本的统一 DNS 行为，也能保留订阅提供方针对特定域名的策略。

`buildDns()` 将 `doh` 解析得到的地址写入 `nameserver-policy` 的 `geosite:cn` 键和 `direct-nameserver`。两个增强模式共用这套逻辑。构建时将生成的 `geosite:cn` 策略放在继承的策略之后，并覆盖上游同名键。现有的 `nameserver` 和 `fallback` 列表继续提供通用与回退解析。[Mihomo DNS 配置](https://wiki.metacubex.one/config/dns/)

### YAML Generator 的参数

静态 YAML 配置文件通过 `scripts/yaml_generator/generator.ts` 穷举参数组合生成：

| 参数 | 可选值 | 数量 |
|------|--------|------|
| `ipv6` | true / false | 2 |
| `full` | true / false | 2 |
| `keepalive` | true / false | 2 |
| `fakeip` | true / false | 2 |
| `quic` | true / false | 2 |
| `tun` | true / false | 2 |
| `grouptype` | select / url-test / load-balance | 3 |
| `adblock` | 0 / 1 / 2 / 3 | 4 |

共计 2⁶ × 3 × 4 = 768 个 YAML 文件。生成时固定启用 `regex: true`，由 Mihomo 在运行时根据订阅填充节点。模拟数据覆盖多个地区，因此静态 YAML 产物使用分组模式。展平模式由单元测试覆盖。

`udp` 刻意不纳入参数组合：生成器在写出前会删除 `proxies`，节点级 UDP 改写对静态产物完全不可见，纳入组合只会使文件数乘以 3 而内容不变。该参数仅作用于 JS 动态覆写。

静态 YAML 的国内 DoH 采用 `args/schema.ts` 中的默认地址。自定义 `doh` 地址只通过 JS 动态覆写的 URL 参数传入。

---

## 输出模式

本项目支持两种部署方式，分别适用于不同使用场景：

### JS 动态覆写（convert.js）

**主要模式。** 运行于 Substore 等订阅转换工具的脚本执行环境。脚本动态分析上游订阅传入的真实代理节点列表，通过节点名称和 `type` 字段分类，并生成代理组、规则、DNS 和 TUN 配置。

这是推荐的使用方式，原因在于：

- 节点分类结果始终反映当前订阅的实际状态，新增或失效的节点会自动归入对应分组
- 代理组可直接枚举具体节点名称（`regex: false`），比正则过滤更精确
- 支持完整的运行时参数覆盖（通过 URL hash 传参）

### 静态 YAML 覆写（yamls/*.yaml）

**备用模式。** 通过 `scripts/yaml_generator/generator.ts` 预先生成的 YAML 配置文件，存放在 `yamls/` 目录下。这些文件使用 `scripts/yaml_generator/fake_proxies.json` 中的模拟节点数据穷举所有参数组合生成，供无法运行 JS 脚本的客户端直接引用。

生成器异步读取输入、清理旧文件并按参数组合顺序写入 YAML。`convert.js` 只读取和执行一次，各组合复用同一个 VM 上下文，转换和 YAML 序列化仍同步执行。

YAML 模式的特点：

- 地区组使用正则过滤（`include-all` + `filter`），两个服务组使用 `include-all` 引入运行时的订阅节点
- 所有参数组合已预编译，用户只需选择对应的 YAML 文件 URL
- 不依赖脚本运行时，兼容性最广

两种模式共享同一套 `catalog/` 与 `builders/` 逻辑，区别仅在于运行时的数据来源和过滤方式。
