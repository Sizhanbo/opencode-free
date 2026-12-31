# opencode-zen-free-fixed

OpenCode Zen 的免费模型，作为 magpie 的**供应商插件**：注册 `opencode-zen-free` 供应商、免密钥登录（key 填 `public`）、自动从 Zen 拉取当前免费模型、伪造 OpenCode 客户端请求。

这是 `@magpie-community/opencode-zen-free-auth` 0.1.42 的分支，唯一的行为改动：**发给 Zen 的核心工具定义换成 OpenCode 2.7.0 的真实定义**（见 `core-tools.mjs`）。

## 为什么要改

OpenCode Zen 的免费档只服务它认为是 OpenCode 自己的请求。除了 UA、`x-opencode-*` 头、`<env>` 环境块，**OpenCode 2.7.0 起还会核对 `edit / glob / grep / read / shell` 五个核心工具的定义**：

- 请求里是上游插件补的占位定义（`"Not available. Never call this tool."`）→ `429 FreeUsageLimitError`（即使额度没用完，OpenCode CLI 同地址照常可用）；
- 请求里是 OpenCode 2.7.0 的真实定义 → `200`。

`core-tools.mjs` 里的定义抓自 2026-12-31 本机 `@opencode/cli 2.7.0` 的请求体；描述原文保留，末尾追加一句 `NOTE: This tool is not available in this session...`，避免模型去调用 agent 没有的工具（Zen 核对的是原文存在，追加不影响）。

## 安装

```sh
magpie plugin add ./opencode-zen-free-fixed
magpie provider on opencode-zen-free
```

装好后在 **Plugins › Installed** 里是 `OpenCode Zen Free (fixed)`；**供应商**页里是 `OpenCode Zen Free`，模型自动拉取（10/10），登录状态沿用原来的 `public` 凭据。上游 `@magpie-community/opencode-zen-free-auth` 不能同时装（同一个 provider id）。

## 和上游的差异

| 文件 | 改动 |
| --- | --- |
| `core-tools.mjs` | 新增：OpenCode 2.7.0 的 `edit/glob/grep/read/shell` 完整定义 |
| `provider.mjs` | `normalizeTools` 不再补占位定义，改为补真实定义；导出 `normalizeTools` 供测试 |
| `package.json` | 包名 `opencode-zen-free-fixed`、magpie name/summary |
| `opencode-zen-free-fixed.test.mjs` | 4 个测试：定义形状、chat/anthropic 协议、不重复 |

其余文件（`index.mjs`、`opencode.mjs`、`opencode2.mjs`、`models.mjs`、`stream.mjs`、`tool-response.mjs`、`unc.mjs`）与上游 0.1.42 一致。

## 什么时候会失效

Zen 的校验随 OpenCode 版本变。再出现 429 时，用当前版本的 opencode 重新抓一份请求，更新 `core-tools.mjs`。抓法见 README 末尾「重新抓取」。

## 重新抓取

1. 备份 `~/.config/opencode/opencode.json`，临时给内置 `opencode` provider 加 `settings.baseURL` 指向本地记录代理（一个转发到 `https://opencode.ai/inference/openai/v1` 的小 HTTP 服务，把 method/path/headers/body 写进 jsonl）；
2. `opencode run --standalone -m opencode/<free-model> "hi"`；
3. 从记录的请求体里取 `tools` 中 `edit/glob/grep/read/shell` 五个 `function` 对象，写入 `core-tools.mjs` 的 `CORE_TOOL_DEFINITIONS`（描述后保留 `NOTE` 后缀）；
4. 还原 `opencode.json`，跑测试：`node --test opencode-zen-free-fixed.test.mjs`。

## 测试

```sh
node --test opencode-zen-free-fixed.test.mjs
```
