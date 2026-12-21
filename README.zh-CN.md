<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer：根据 Tab 内容为 Paseo workspace 起名" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/stv1024/paseo-tab-namer/releases"><img alt="Version" src="https://img.shields.io/npm/v/paseo-tab-namer?style=flat-square" /></a>
  <img alt="Paseo" src="https://img.shields.io/badge/paseo-%E2%89%A5%200.16.0-7ccba0?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-node%3Atest-555?style=flat-square" />
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

---

**Tab Namer** 用你在 [Paseo](https://github.com/getpaseo/paseo) 中启用的模型，根据对话生成简短的名称。插件不修改目录名或 Git 分支。

> **版本提示**　已发布的 **0.3.1** 只能重命名 Workspace。下文的「当前 Tab」目标和无项目工作区支持尚未发版。若安装版没有目标切换控件，请按 Workspace 流程操作。

例如，你正在 Tab A 里修复登录问题，Tab B 刚刚完成了部署。要改 A 的标题，在新版标题栏选 **当前 Tab**。要用 A 的对话为整个工作区命名，选 **Workspace → 指定 Tab → A**。**最近 Tab** 可能选中 B。

## 截图

<p align="center">
  <img src="docs/images/popover.png" alt="从 workspace 顶部打开的 Tab Namer 弹窗" width="100%" />
  <br /><sub>工作区命名示意图，未显示新版目标切换控件。</sub>
</p>

<p align="center">
  <img src="docs/images/settings.png" alt="Tab Namer 设置页" width="100%" />
  <br /><sub>设置对本机所有 workspace 生效：服务、模型、思考强度、预算与提示词。</sub>
</p>

> 图片为根据插件真实界面和 Paseo 深色主题制作的示意图，源文件见 [`docs/media-src`](docs/media-src)。

## 安装

需要 **Paseo 0.16.0 或更新版本**。新版「当前 Tab」还要求客户端提供焦点所在 Agent 的信息。目标切换已在 Paseo 0.22.1 Web 客户端使用模拟会话验证。

```sh
paseo plugin install npm:paseo-tab-namer
```

这条命令安装已发布的 npm 包。之后可用 `paseo plugin update tab-namer` 更新。

首次使用请打开 **设置 → Tab Namer**，选择 **服务** 和 **模型**，再点 **保存设置**。

## 使用

点击工作区标题栏的 **✨ Tab Namer**。在尚未发布的版本中，先看弹窗顶部选中了哪个目标。

| 目标 | 生成时读取什么 | 应用后改变什么 |
| --- | --- | --- |
| **当前 Tab** | 仅焦点所在 Agent 的对话 | 只改这个 Agent 在 Paseo 中的显示标题。其他 Tab 和工作区名称不变 |
| **Workspace** | 选 **最近 Tab**、**全部 Tab** 或 **指定 Tab**。最近按更新时间排序，范围可包含已归档的对话 | 只改工作区显示名称。所有 Tab 标题不变 |

Paseo 能识别焦点所在的 Agent 面板，且该 Agent 属于当前工作区、未归档、不是命名助手时，默认选 **当前 Tab**。焦点在终端或文件面板、宿主缺少布局接口，或找不到有效 Agent 时，此选项会禁用，默认选 **Workspace**。插件不会用最近活跃的 Agent 猜测焦点。

1. 等待设置和 Tab 列表加载。要检查发送内容，点 **更多 → 预览输入**。预览不调用模型，也不改名。生成时会重新读取最新对话，所选范围至少需有一条用户消息。
2. 点击 **生成名称**。生成后会自动尝试应用。请等到显示 **已自动应用** 后再关闭弹窗或重命名页面。要换一个名称，点 **再次生成**。
3. 也可以在 **名称** 中输入单行文字（最多 120 个字符），再点 **应用** 或按回车。手动改名不调用模型。

**命令中心** 的改名操作始终以 Workspace 为目标。`Tab Namer：根据当前 Tab` 只是预选当前对话作为取材范围。也可用 `Tab Namer：选择 workspace 重命名` 搜索工作区，或用 `Tab Namer：重命名当前 workspace`。用 `Tab Namer 设置` 更改模型和提示词。

### 保存与冲突（尚未发布）

- 切换目标、切换焦点或关闭弹窗后，尚未提交的旧结果不会自动写入。模型请求可能仍在运行，已经提交的写入也可能完成。请先核对标题再重试。
- **当前 Tab** 的自动和手动保存都需要主机提供 Paseo CLI。`PASEO_CLI` 必须指向绝对路径。插件通过 `status --json` 核对主机，用 `ls -g --background --json` 核实 Agent、所属工作区及原名，再用 `paseo agent update <agent-id> --name <title>` 改名并回读。CLI 不可用或检查失败时，插件不会改写 Workspace 作为替代。
- 如果其他窗口已改名，或写入结果无法确认，请点 **刷新状态**，确认实际标题后再决定是否重试。

## 工作原理

<p align="center">
  <img src="docs/images/flow.png" alt="读取 Tab → 适配预算 → 调用服务 → 应用并清理" width="100%" />
</p>

生成时，插件在工作区中启动临时后台会话 **Tab Namer**，将命名提示词和所选对话文字交给配置的服务。助手不会打开新 Tab，也不会参与后续取材。工具日志、推理过程和原始图片不作为对话内容发送。

### 运行位置与并发（尚未发布）

- **有项目**　服务端处理预览和生成，同时最多三项，每个工作区一项。服务端尝试用已核实的 CLI 删除临时助手，失败时尝试归档。
- **无项目**　Paseo 0.22.1 的插件服务端看不到这类工作区。应用端读取对话、预览输入、生成名称并保存工作区名称。任务结束后，应用端尝试归档助手。请保持应用运行。每个应用实例最多同时处理三项本地任务，每个工作区一项。不同客户端没有共享锁，请避免同时修改同一工作区。
- 两类工作区的 **当前 Tab** 写入都经过主机 CLI。服务端按工作区串行保护写入。收到忙碌提示时，请等待当前操作完成后重试。

## 设置

| 设置         | 默认值             | 说明                                   |
| ------------ | ------------------ | -------------------------------------- |
| 服务与模型   | 未选择             | 列表来自本机 Paseo 已启用的服务        |
| 思考强度     | 模型默认           | 命名任务简单，较低强度通常更快         |
| 最大输入预算 | 128,000            | 可设 2,048–256,000，保守上界           |
| 工作区取材范围 | 最近 Tab           | 或全部 Tab                             |
| 内容         | 用户与助手文字     | 或仅用户文字                           |
| 名称长度     | 最多 48 个字符     | 8–120                                  |
| 请求超时     | 180 秒             | 15–600                                 |
| 命名提示词   | 内置中文提示词     | 所有 workspace 共用，可恢复默认        |

<details>
<summary><b>关于输入预算</b></summary>

不同模型的 tokenizer 不同，因此预算按 **UTF-8 字节数加 256** 计算，包含系统提示词和选取的消息。这个数通常显著高于实际 tokens：128,000 的预算通常容纳几万个实际 tokens。服务返回用量时界面会显示实际数值；请确保所选模型的上下文窗口足够容纳该预算。

短 Tab 的文字完整纳入。超限时每个 Tab 保留开头约 25% 和近期约 75%；多个 Tab 公平分配预算，短 Tab 退还未用空间。很长的 Tab 分页读取，有读取页数上限。一次最多处理 100 个 Tab。预览会明确显示是否截取。

Claude Code、Codex 等服务会附带自身的系统提示词与工具定义，因此实际计费的输入 tokens 会高于命名内容本身。提示词要求模型不调用工具；若模型仍请求工具权限，任务会停止并报错。

</details>

## 隐私

- 可通过预览查看发送给所选服务的对话文字和标题。为 Workspace 命名时还会附上项目标签及工作区当前名称。
- 预览输入不会调用模型，也不会修改名称。
- 插件不保存任何凭据；设置保存在 Paseo 的 host settings 中。
- 服务端通常在任务启动约十分钟后清理任务结果。

## 限制

- Paseo 不支持把插件按钮放入原生 workspace 右键菜单或重命名对话框，因此改为提供顶部按钮和命令中心条目。插件不使用侧栏，不占用手机端 workspace 列表的空间。
- 只能依据 Paseo 当前可读取的记录命名，无法恢复宿主已丢弃的历史。
- 宿主没有原子 compare-and-set 接口，无法防止“检查后、写入前”这一瞬间的并发修改。

## 开发

```sh
npm ci
npm run typecheck
npm test                      # server/ 下的 node:test 测试

# 连接本机 Paseo，对当前目录对应的 workspace 跑一次真实命名，不修改名称
npm run test:smoke -- <provider>/<model>

paseo plugin install .        # 从本地目录安装
paseo plugin reload tab-namer # 修改后重新加载
```

Paseo 从 Git 安装插件时直接用 esbuild 打包源码，**不执行 `npm install`**。运行时代码只能导入 Paseo 自带的 `@getpaseo/plugin`、`react`、`react-native`、`zod` 和 Node 内置模块；`devDependencies` 只用于类型检查、测试和脚本。

```
index.client.tsx   界面入口：顶部按钮、页面、命令中心
index.server.ts    RPC 处理与后台任务
client/            重命名弹窗/页面、设置页、通用组件
server/            CLI 标题写入、会话清理和测试
shared/            RPC 契约、设置、Tab 读取、预算和命名逻辑
docs/media-src/    README 插图的 HTML 源（node docs/media-src/render.mjs）
```

## 参与贡献

欢迎提交 Issue 和 Pull Request。提交 PR 前请运行 `npm run typecheck` 和 `npm test`；涉及命名质量的改动，请附上 `npm run test:smoke` 的前后对比。

Stephen Zhou 开发 · [在 X 上关注](https://x.com/stv1024) · [更多 Paseo 插件](https://paseo.sh/plugins/stv1024)

## 许可证

[MIT](LICENSE) © Stephen Zhou
