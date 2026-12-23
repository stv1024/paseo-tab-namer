<p align="center">
  <img src="docs/images/banner.png" alt="Tab Namer 手动改名与对话预览" width="100%" />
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

**Tab Namer** 可手动修改 [Paseo](https://github.com/getpaseo/paseo) 中工作区或当前 Agent 的显示名称，也可预览所选对话。目录名和 Git 分支保持不变。

> **安全提示**　在 Paseo 0.22.1 上，自动生成保持禁用。0.5.0 和 0.4.0 会把历史对话交给有工具权限的 Agent，可能触发实际操作。请停用旧版自动命名。回退到 0.4.0 仍有风险。升级到修复版后，请重新加载所有客户端，尤其是处理无项目工作区的客户端。

## 截图

<p align="center">
  <img src="docs/images/popover.png" alt="从 workspace 顶部打开的 Tab Namer 弹窗" width="100%" />
  <br /><sub>顶部两个自动生成按钮已置灰。手动编辑名称后点「应用」。</sub>
</p>

<p align="center">
  <img src="docs/images/settings.png" alt="Tab Namer 设置页" width="100%" />
  <br /><sub>预览设置适用于此主机的所有工作区。更换模型不会启用自动生成。</sub>
</p>

> 图片为根据插件真实界面和 Paseo 深色主题制作的示意图，源文件见 [`docs/media-src`](docs/media-src)。

## 安装

需要 **Paseo 0.16.0 或更新版本**。「重命名 Agent」还要求客户端提供焦点所在 Agent 的信息。双按钮已在 Paseo 0.22.1 Web 客户端使用模拟会话验证。

```sh
paseo plugin install npm:paseo-tab-namer
```

这条命令安装已发布的 npm 包。之后可用 `paseo plugin update tab-namer` 更新。

手动改名和预览无需配置模型。安装前请核对已发布版本的更新记录。

## 使用

点工作区标题栏的 ✨ **Tab Namer**。编辑 **Workspace 名称** 或 **当前 Agent 名称**，输入单行文字（最多 120 个字符），再点 **应用** 或按回车。手动改名不调用模型。在 Paseo 0.22.1 上，顶部的两个自动生成按钮已禁用。

| 目标 | 在「更多」中预览 | 手动应用后改变什么 |
| --- | --- | --- |
| **当前 Agent** | 仅焦点所在 Agent 的对话 | 只修改该 Agent 的显示标题 |
| **Workspace** | 最近更新、全部或指定的 Tab | 只修改工作区显示名称 |

预览只使用当前工作区未归档的对话，排除旧版命名助手。最近更新的 Tab 可能与当前 Tab 不同。预览需要至少一条用户消息，不会改名。无法确认焦点时，Agent 入口提示你选择有效的 Agent。

**命令中心** 的改名操作始终以 Workspace 为目标。`Tab Namer：根据当前 Tab` 只是预选当前对话作为取材范围。也可用 `Tab Namer：选择 workspace 重命名` 搜索工作区，或用 `Tab Namer：重命名当前 workspace`。用 `Tab Namer 设置` 更改模型和提示词。

### 保存与冲突

- 提交后可以关闭弹窗或切换 Tab 和工作区。任务只会尝试修改点击时的目标。请保持客户端运行，重开同一目标可查看进度或结果。刷新页面或重载插件可能中断任务。
- **当前 Agent** 的手动保存都需要主机提供 Paseo CLI。`PASEO_CLI` 必须指向绝对路径。插件通过 `status --json` 核对主机，用 `ls -g --background --json` 核实 Agent、所属工作区及原名，再用 `paseo agent update <agent-id> --name <title>` 改名并回读。CLI 不可用或检查失败时，插件不会改写 Workspace 作为替代。
- 如果其他窗口已改名，或写入结果无法确认，请点 **刷新状态**，确认实际标题后再决定是否重试。

## 安全边界

Paseo 0.22.1 的 Agent 接口不能保证禁用所有内置工具、MCP 和宿主工具。在该版本上，客户端、服务端和无项目路径均拒绝自动生成，不创建命名助手，也不将对话发送给模型。

开发分支按 [尚未合并的无工具 Agent 提案](https://github.com/getpaseo/paseo/pull/10394) 实现了兼容路径，仅用合成替身验证。只有主机和所选服务都声明支持后，插件才会请求创建无工具权限的临时后台 Agent。发送历史前还要检查 Agent 的权限、模型、标签和所属工作区。不会回退到普通 Agent。

点击可用的生成按钮会将所选对话交给该服务。固定系统指令独立发送。对话、标题和风格偏好作为转义后的 JSON 资料，首尾重申任务。只接受一个仅含 `title` 的 JSON 对象。结束时归档临时 Agent，归档记录可能保留输入。

- **有项目**　服务端同时最多处理三项预览，每个工作区一项。
- **无项目**　应用端读取对话、预览和保存工作区名称。每个应用实例最多同时处理三项本地任务，每个工作区一项。不同客户端没有共享锁。
- 两种工作区的 Agent 改名都需要主机 CLI。

## 设置

| 设置         | 默认值             | 说明                                   |
| ------------ | ------------------ | -------------------------------------- |
| 服务与模型   | 未选择             | 列表来自本机 Paseo 已启用的服务        |
| 思考强度     | 模型默认           | 仅适用于支持无工具模式的服务         |
| 最大输入预算 | 128,000            | 可设 2,048–256,000，保守上界           |
| 工作区取材范围 | 最近 Tab           | 或全部 Tab                             |
| 内容         | 用户与助手文字     | 或仅用户文字                           |
| 名称长度     | 最多 48 个字符     | 8–120                                  |
| 请求超时     | 180 秒             | 15–600                                 |
| 命名提示词   | 内置中文提示词     | 所有 workspace 共用，可恢复默认        |

<details>
<summary><b>关于输入预算</b></summary>

不同模型的 tokenizer 不同，因此预算按 **UTF-8 字节数加 256** 计算，包含系统提示词和选取的消息。这个数通常显著高于实际 tokens：128,000 的预算通常容纳几万个实际 tokens。

短 Tab 的文字完整纳入。超限时每个 Tab 保留开头约 25% 和近期约 75%；多个 Tab 公平分配预算，短 Tab 退还未用空间。很长的 Tab 分页读取，有读取页数上限。一次最多处理 100 个 Tab。预览会明确显示是否截取。

</details>

## 隐私

- 工作区预览包含项目标签、工作区当前名称、所选对话标题和文字。工具日志、推理过程和原始图片不进入预览。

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

npm run test:smoke            # 仅合成数据和替身，不连接 daemon 或模型

paseo plugin install .        # 从本地目录安装
paseo plugin reload tab-namer # 修改后重新加载
```

Paseo 从 Git 安装插件时直接用 esbuild 打包源码，**不执行 `npm install`**。运行时代码只能导入 Paseo 自带的 `@getpaseo/plugin`、`react`、`react-native`、`zod` 和 Node 内置模块；`devDependencies` 只用于类型检查、测试和脚本。

```
index.client.tsx   界面入口：顶部按钮、页面、命令中心
index.server.ts    RPC 处理与后台任务
client/            重命名弹窗/页面、设置页、通用组件
server/            CLI 标题写入和隔离测试
shared/            RPC 契约、设置、Tab 读取、预算和命名逻辑
docs/media-src/    README 插图的 HTML 源（node docs/media-src/render.mjs）
```

## 参与贡献

欢迎提交 Issue 和 Pull Request。提交 PR 前请运行 `npm run typecheck` 和 `npm test`；涉及安全边界的改动，请运行 `npm run test:smoke`。

Stephen Zhou 开发 · [在 X 上关注](https://x.com/stv1024) · [更多 Paseo 插件](https://paseo.sh/plugins/stv1024)

## 许可证

[MIT](LICENSE) © Stephen Zhou
