import { LANGUAGE_MISMATCH } from "../shared/language";

// RPC and local jobs share the existing error strings. Translate known
// diagnostics at display time, leaving provider and host details untouched.
const english = new Map([
  [
    LANGUAGE_MISMATCH,
    "Could not verify the title language. Check the plugin versions and settings on the client and host, then retry.",
  ],
  [
    "设置无效，请打开 Tab Namer 设置修复。",
    "Open Tab Namer settings to fix invalid preferences.",
  ],
  [
    "临时 Agent 不可用。请检查设置或手动改名。",
    "Temporary Agent unavailable. Check settings or rename manually.",
  ],
  [
    "命名未正常完成，已停止。请手动改名。",
    "Generation stopped before completion. Rename manually.",
  ],
  [
    "命名记录不完整或包含工具请求，已停止。",
    "Stopped because the transcript was incomplete or contained a tool request.",
  ],
  [
    "未收到唯一的 JSON 标题。请手动改名。",
    "Expected one JSON title. Rename manually.",
  ],
  [
    "模型未返回有效的单行名称。请手动改名。",
    "The model did not return a valid single-line name. Rename manually.",
  ],
  ["命名失败。", "Naming failed."],
  [
    "此 workspace 正在处理命名请求，请等待完成。",
    "This workspace already has a naming task. Wait for it to finish.",
  ],
  [
    "已有命名任务正在处理，请稍后重试。",
    "A naming task is in progress. Try again later.",
  ],
  [
    "已有 3 个命名任务正在运行，请稍后重试。",
    "Three naming tasks are running. Try again later.",
  ],
  [
    "命名任务已过期或插件已重新加载，请重试。",
    "The task expired or the plugin reloaded. Try again.",
  ],
  [
    "Workspace 不存在或已归档。请刷新后重试。",
    "Workspace missing or archived. Refresh and try again.",
  ],
  [
    "Tab 正在压缩或更新，请稍后重试。",
    "Tab history is being updated. Try again later.",
  ],
  ["无法确定当前 Tab。", "Could not identify the current Tab."],
  [
    "此范围内没有可读取的 Tab。请选择其他 Tab。",
    "No readable Tabs in this selection. Choose another Tab.",
  ],
  [
    "此 workspace 超过 100 个 Tab，请选择一个 Tab 生成名称。",
    "More than 100 Tabs. Choose one as the source.",
  ],
  [
    "此范围内没有用户消息，无法可靠地生成名称。",
    "Select a Tab containing a user message.",
  ],
  [
    "过长的 Tab 已保留开头与近期内容，部分历史未载入。",
    "Only the beginning and recent history of long Tabs were loaded.",
  ],
  [
    "每个 Tab 的输入预算不足，请减少 Tab 数量或增大预算。",
    "Insufficient budget per Tab. Select fewer Tabs or increase the limit.",
  ],
  [
    "命名规则或 Tab 数量占用了输入预算。请缩短偏好、减少 Tab 数量或增大预算。",
    "Shorten the preferences, select fewer Tabs or increase the input limit.",
  ],
  [
    "预算内没有保留用户消息，请增大输入预算。",
    "No user messages fit. Increase the input limit.",
  ],
  ["输入预算检查失败。", "Input budget check failed."],
  ["命名目标已切换。", "The rename target changed."],
  [
    "名称已在其他窗口中修改。请重新加载后再保存。",
    "Name changed in another window. Reload before saving.",
  ],
  ["名称必须是单行文本。", "Enter a single-line name."],
  [
    "无法确认 workspace 名称。请刷新状态。",
    "Could not verify the workspace name. Refresh to check.",
  ],
  [
    "无法确认 Paseo CLI 路径或主机。",
    "Could not verify the Paseo CLI path or host.",
  ],
  [
    "无法确认 Paseo CLI 连接到当前主机。",
    "Could not verify the Paseo CLI connection to this host.",
  ],
  ["Tab 地址无效。", "Invalid Tab address."],
  [
    "无法核实当前 Tab 及所属 workspace。请刷新状态。",
    "Could not verify the Tab and workspace. Refresh to check.",
  ],
  [
    "Tab 名称已在其他窗口中修改。请刷新状态。",
    "Tab name changed in another window. Refresh to check.",
  ],
  [
    "Paseo CLI 更新失败或无法确认 Tab 名称。请刷新状态后再操作。",
    "Paseo CLI could not update or verify the Tab name. Refresh before retrying.",
  ],
]);

export function feedback(message: string, chinese: boolean) {
  if (chinese) return message;
  const limit = /^名称必须是非空单行文本，且不能超过 (\d+) 个字符。$/.exec(
    message,
  );
  if (limit)
    return `Enter one nonempty line of at most ${limit[1]} characters.`;
  if (message.startsWith("无法读取 Tab "))
    return "Could not read Tab " + message.slice("无法读取 Tab ".length);
  return english.get(message) ?? message;
}
