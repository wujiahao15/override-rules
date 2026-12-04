## powerfullz 的 Mihomo/Substore 覆写规则

[![](https://data.jsdelivr.com/v1/package/gh/powerfullz/override-rules/badge?style=rounded)](https://www.jsdelivr.com/package/gh/powerfullz/override-rules)

本仓库为 Mihomo/Substore 设计，提供高效、灵活的覆写规则（**不建议用于 Stash**）。核心特色如下：

* 去广告规则可选用 [Cats-Team/AdRules](https://adrules.top/)、[秋风广告规则](https://awavenue.top/) 或 [217heidai/adblockfilters](https://github.com/217heidai/adblockfilters)。
* 对于支持传入参数的客户端，如 SubStore，提供了如`adblock`、`grouptype`等多种参数，无须更改脚本文件即可通过传入参数改变脚本行为，随心定制输出。
* 提供「谷歌服务」和「AI服务」两个专用代理组，可分别为这些服务选择节点或地区组。
* 定期精简冗余规则，目录结构清晰，维护便捷。
* 尽可能使用 [domain-list-community](https://github.com/v2fly/domain-list-community) 等社区维护列表 GeoSite/GeoIP，规则列表采用`rule-providers`引入，独立于配置文件订阅更新，即使不更新订阅分流规则也能与时俱进。
* IP 规则默认添加 `no-resolve`，有效减少本地 DNS 解析，提升上网速度，防止 DNS 泄露。
* 动态覆写：自动识别节点国家/地区，根据传入的`threshold`参数量身定制国家/地区节点组，配置更智能。

本项目为本人自用，欢迎交流建议（Issue/PR）。如无反馈，将优先满足个人需求以及修复自己在日常使用中发现的问题。

[点击访问 GitLab 上的镜像](https://git.l3zc.com/powerfullz/override-rules)

### AFF

#### FlowerCloud

[注册链接](https://api-flowercloud.com/aff.php?aff=4352)

目前我的主力机场，也是一家老牌一线机场了，线路扎实，冗余足够，实验性节点0.2倍率，部分地区的高级节点是家宽落地，用起来还是很舒服的。

#### CNIX

[注册链接](https://nozomi.wtf/auth/register?code=2d50f605de)

开了很多年的一家机场，目前有各种针对不同运营商的优化线路。可玩性还是很高的，缺点就是审计规则比较多，而且禁止测速。

### 使用方法

在本地使用本仓库的配置时，运行 `npm install` 和 `npm run artifacts`，再导入生成的 `convert.min.js` 或选择 `yamls/` 下的覆写文件。以下下载示例使用上游发布地址。

**Clash Party/Sparkle**

> [!TIP]
> Clash Party 不支持给脚本传入参数，如果需要传入参数，请使用集成的 Substore。

1.  推荐直接使用 JS 动态覆写：`https://cdn.jsdelivr.net/gh/powerfullz/override-rules/convert.min.js`
2.  打开 Clash Party → 左侧「覆写」→ 粘贴上述链接导入。
3.  打开「订阅管理」→ 目标订阅右上角三个点 → 「编辑信息」→ 选择该覆写脚本 → 保存。

需要注意，Clash Party 在默认设置下还会接管 DNS 和 SNI（域名嗅探），需要手动在设置中关闭「控制 DNS 设置」和「控制域名嗅探」两个选项。

**Clash Verge 系（Clash Verge Rev、Clash Nyanpasu 等）**

直接复制需要的 YAML 格式覆写粘贴到覆写规则部分（无法自动更新）。

**SubStore**

参考[最速 Substore 订阅管理指南](https://blog.l3zc.com/2025/03/clash-subscription-convert/)。

2025/06/17 更新：新增 JavaScript 格式覆写，更易于维护，已经成为首选方式。JavaScript 格式覆写支持在脚本链接末尾加入`#`以传入参数，传入多个参数时，用`&`分隔，例如`#grouptype=2`。

目前支持的参数：

*   `grouptype`：地区代理组类型（0=手动选择 select，1=自动测速 url-test，2=负载均衡 load-balance，默认 1）
*   `ipv6`：启用 IPv6 支持（默认 false）
*   `full`：生成完整配置（适合纯内核启动，默认 false）
*   `keepalive`：启用 TCP Keep Alive（默认 false）[^fn2]
*   `fakeip`：DNS 增强模式使用 `fake-ip` 而不是 `redir-host`（开启后可能有助于解决 TUN 模式无法上网的问题；未传参时默认 `true`，显式传 `false` 时使用 `redir-host`）
*   `doh` 指定国内域名和 `DIRECT` 出口解析使用的 HTTPS DNS 地址，默认 `https://dns.alidns.com/dns-query`。适用于 `fake-ip` 和 `redir-host`，详见下方示例。
*   `quic`：允许 QUIC 流量（UDP 443，默认 false）[^quic]
*   `regex`：启用后，地区组和两个服务组通过 `include-all` 动态引入节点，地区组另用 `filter` 匹配地区（默认 false）[^regex]
*   `tun`：启用 TUN 模式（gvisor 栈，自动配置路由排除地址与 DNS 劫持，默认 false）
*   `threshold`：国家/地区节点数量小于该值时不显示分组（默认 2）；过滤后不足 2 个地区时自动展平，不再生成地区组
*   `adblock`：去广告规则（0=关闭，1=adrules.top，2=217heidai，3=AWAvenue，默认 3）。启用时，命中广告规则的流量直接由 `REJECT` 拦截。
*   `udp`：调整节点 UDP 参数（0=强制关闭，1=保持原样，2=强制开启，默认 1）[^udp]

> **向后兼容**：旧的 `loadbalance` 参数仍然可用。当 `grouptype` 未指定时，`loadbalance=true` 等价于 `grouptype=2`，`loadbalance=false` 等价于 `grouptype=1`。

> **地区组展平**：`threshold` 过滤后至少有 2 个地区达标时，两个服务组均可选择地区组、普通节点或 `DIRECT`。不足 2 个地区时，两个服务组直接提供普通节点。展平时，默认模式下 `DIRECT` 仍可选择，正则模式下 `DIRECT` 作为空组的兜底出口。

[^quic]: 默认屏蔽了 QUIC 流量防止节点 UDP 性能不佳影响上网体验，如果确信节点质量良好，建议设置为 true。
[^regex]: 默认由覆写脚本枚举节点。启用正则模式后，Mihomo 可以动态加入客户端额外导入的节点，脚本在 `exclude-filter` 中写入已识别的 Tailscale 节点名。
[^udp]: 仅改写输出配置中各节点的 `udp` 字段，不改变分流规则：`quic=false`（默认）时仍会拦截 UDP 443 的 QUIC 流量，`udp=2` 不会绕过该规则。`udp=0` 会使依赖 UDP 的应用（如游戏、语音通话）无法经由代理传输；hysteria2、TUIC、WireGuard 等本身以 UDP 承载的协议通常忽略该字段，无法借此关闭其底层 UDP 传输。非法取值（如 `udp=4`、`udp=true`）回退为默认值 1。该参数仅对 JS 动态覆写生效：静态 YAML 产物不包含 `proxies`，不受其影响。

说明：布尔参数支持字符串 true/false 或 1/0；`grouptype`、`adblock`、`udp` 为多态数字参数，只接受各自说明中的取值。注：预生成的 YAML 格式覆写（`yamls/` 目录）固定使用正则模式，不受 `regex` 参数影响。

[^fn2]: 无特殊需求不要启用，否则会造成[移动设备异常耗电问题](https://github.com/vernesong/OpenClash/issues/2614)。

#### JS 覆写使用示例

想要国家/地区代理组自动选择延迟最低的节点，使用`grouptype=1`参数，在 Substore「脚本操作」处填入脚本链接：

```
https://cdn.jsdelivr.net/gh/powerfullz/override-rules/convert.min.js#grouptype=1
```

可在脚本链接末尾加上 `#doh=https://doh.pub/dns-query` 选择其他国内 DoH 服务，也可用 `&` 与其他脚本参数连接。

`doh` 接受一个绝对 `https://` 地址，支持域名或 IP、自定义端口和路径。输入为空或无效时使用默认值，含用户名、密码、`?` 查询或 `#` 片段的地址也会回退。可用 `encodeURIComponent()` 编码整个参数值来保留路径中的转义字符。例如，自建地址 `https://dns.example.com:8443/custom%20path/dns-query` 可写成 `#doh=https%3A%2F%2Fdns.example.com%3A8443%2Fcustom%2520path%2Fdns-query`。

如果想第一时间体验最新加入的 ~~Bug~~ 功能，可以使用 preview 分支的 Github Raw 链接：

```
https://raw.githubusercontent.com/powerfullz/override-rules/refs/heads/preview/convert.min.js
```

### 关于 DNS 泄露的说明

很多人问用了这覆写规则跑 DNS 泄露测试说会泄露，为此我写了一篇文章澄清一些误解，具体请看[「关于 DNS 泄露及其相关误解的说明」](https://blog.l3zc.com/2026/05/dns-leak-misunderstanding/)。

`doh` 写入 `dns.nameserver-policy` 的 `geosite:cn` 策略和 `dns.direct-nameserver`。脚本用此地址覆盖上游同名国内策略，保留上游更具体的域名策略以及现有的通用 DNS 和境外回退 DNS。[Mihomo DNS 配置](https://wiki.metacubex.one/config/dns/)

### 代理组与分流

配置只生成「AI服务」「谷歌服务」和达到阈值的地区组。两个服务组可独立选择出口。

- 阿里、腾讯、小红书和字节跳动相关域名直连。字节跳动规则覆盖抖音、豆包、飞书、剪映和 TikTok，阿里规则也单独覆盖千问。这些直连规则排在广告与 QUIC 拦截之后、AI 与谷歌分流之前。[字节跳动域名集](https://github.com/v2fly/domain-list-community/blob/master/data/bytedance)
- `AI服务` 匹配 GeoSite 的境外 AI 类别和补充 AI 规则集，优先于谷歌规则。
- `谷歌服务` 包含 Google 和 YouTube。Google Play 国内 CDN 继续直连。
- GFWList 命中的流量和其他未命中规则的流量走 Mihomo 内置的 `GLOBAL`。首次使用时默认选择 `DIRECT`，可在客户端的 `GLOBAL` 中选择地区组或节点。[Mihomo 内置代理组说明](https://wiki.metacubex.one/config/proxy-groups/built-in/#global)

局域网、中国大陆 IP、微软国内服务和 Steam 修复规则命中的流量继续直连。

### 关于链式代理的说明

在 Substore 添加自建节点时，可以将 `dialer-proxy` 指向订阅中的具体前置节点。使用旧配置的 `dialer-proxy: "前置代理"` 时，脚本会在订阅中找不到同名节点的情况下改用 `DIRECT` 拨号。

### 关于 Tailscale 的说明

JS 动态覆写将 `100.64.0.0/10`、`fd7a:115c:a1e0::/48` 和 `ts.net` 的流量路由到订阅中第一个名称可用于分流规则的 Tailscale 节点，并相应调整 TUN 路由。节点名称须无逗号和首尾空白，并避开保留名称 `GLOBAL`。脚本从服务组和地区组的候选里排除已识别的 Tailscale 节点。

```yaml
proxies:
  - name: "Tailscale出口"
    type: tailscale
    auth-key: tskey-auth-xxxxxxxx
    control-url: https://controlplane.tailscale.com
    ephemeral: true
    udp: true
```

### 关于自动生成的 YAML 格式覆写

除了直接引用动态构建的 JS 覆写脚本外，你也可以使用预先生成好的静态 YAML 覆写文件。这适用于某些不支持执行 JS 的客户端（例如旧版的 Clash Verge）。

> [!NOTE]
> 为了保持代码仓库的纯净，`main` 主分支不再跟踪和提交生成的产物文件（如 `convert.js` 和 `yamls/`）。
> 这些构建产物目前统一由 Github Actions 的 Release 工作流在发布 `v*` 版本时，构建并自动推送到当前分支及 Release 中；工作流会自动根据 Tag（例如 `v2.1.0`）同步 `package.json` / `package-lock.json` 的版本号，无需手动改版本。

获取 YAML 覆写文件的链接格式如下：

- **最新正式版**：`/yamls/*.yaml` (默认主分支或不带分支名)
- **特定历史版本**：`@vX.Y.Z/yamls/*.yaml`

文件命名规则依据支持的开关参数穷举，格式如下：

```text
config_gt-{0|1|2}_adblock-{0|1|2|3}_ipv6-{0|1}_full-{0|1}_keepalive-{0|1}_fakeip-{0|1}_quic-{0|1}_tun-{0|1}.yaml
```

**获取示例（开启 full，其余关闭）：**
```text
https://cdn.jsdelivr.net/gh/powerfullz/override-rules/yamls/config_gt-0_adblock-0_ipv6-0_full-1_keepalive-0_fakeip-0_quic-0_tun-0.yaml
```

**固定版本获取示例：**
```text
https://cdn.jsdelivr.net/gh/powerfullz/override-rules@v0.1.0/yamls/config_gt-0_adblock-0_ipv6-0_full-1_keepalive-0_fakeip-0_quic-0_tun-0.yaml
```

*注：CI 仅套用了一份虚拟的 `fake_proxies.json` 来模拟生成 YAML，因此它无法像 JS 动态脚本那样根据你的实际节点智能生成专属分组策略，只能保守地包含常用的国家/地区。为了最高效的分流体验，仍强烈推荐使用 JS 覆写。*

静态 YAML 统一采用默认国内 DoH。要通过链接参数自定义地址，请用 JS 动态覆写。

### 如何自定义与贡献

**如果你想基于本项目深度定制自己专属的覆写规则：**

请阅读 [如何自定义专属覆写规则](docs/HOW_TO_CUSTOMISE.md)。里面详细介绍了如何修改默认参数、调整代理组及增添自定义的 Rule Providers。

**如果你想为本项目贡献代码或新增特性：**

请阅读 [贡献指南](docs/HOW_TO_CONTRIBUTE.md)。里面包含关于代码规范、开发流与提交 PR 的要求。

**如果你是 AI AGENT：**

请阅读 [`./AGENTS.md`](./AGENTS.md)。
