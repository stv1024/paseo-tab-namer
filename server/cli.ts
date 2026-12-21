import { execCommand } from "@getpaseo/plugin/server";
import { isAbsolute } from "node:path";
import { z } from "zod";
import { saveTabRpc } from "../shared/contracts";
import { GENERATOR_LABEL } from "../shared/model";
import type { PaseoApi } from "../shared/types";

// A local CLI can point to another daemon. Bind every operation to the
// verified home and compare the server ID with the SDK handle, never the UI.
export async function verifiedCli(serverId: string, exec = execCommand) {
  const command = process.env.PASEO_CLI?.trim();
  if (!command || !isAbsolute(command) || !serverId)
    throw new Error("无法确认 Paseo CLI 路径或主机。");
  const home = process.env.PASEO_HOME;
  const options = { timeout: 15000, maxBuffer: 8 * 1024 * 1024 };
  const status = await exec(
    command,
    [...(home ? ["--home", home] : []), "status", "--json"],
    options,
  )
    .then((r) => JSON.parse(r.stdout))
    .catch(() => null);
  if (
    status?.serverId !== serverId ||
    typeof status.home !== "string" ||
    !isAbsolute(status.home)
  )
    throw new Error("无法确认 Paseo CLI 连接到当前主机。");
  return (args: string[]) =>
    exec(command, ["--home", status.home, ...args], options);
}

const row = z.object({
  id: z.string(),
  name: z.string(),
  workspaceId: z.string(),
  archivedAt: z.null(),
  labels: z.record(z.string(), z.string()),
});

export async function saveTabTitle(
  paseo: PaseoApi,
  input: z.infer<typeof saveTabRpc.input>,
  exec = execCommand,
) {
  const { workspaceId, agentId, title, expectedTitle } =
    saveTabRpc.input.parse(input);
  const address = paseo.agents.ref(agentId).address;
  if (address.agentId !== agentId) throw new Error("Tab 地址无效。");
  const cli = await verifiedCli(address.serverId, exec);
  // Plugin server sessions in 0.22.1 cannot fetch projectless agents.
  // CLI inspect omits workspaceId. ls includes it, even for managed workspaces.
  async function read() {
    const list = await cli(["ls", "-g", "--background", "--json"])
      .then((r) => JSON.parse(r.stdout))
      .catch(() => null);
    const match = Array.isArray(list)
      ? list.filter((a) => a?.id === agentId)
      : [];
    const result = row.safeParse(match.length === 1 ? match[0] : null);
    if (
      !result.success ||
      result.data.workspaceId !== workspaceId ||
      result.data.labels[GENERATOR_LABEL] !== undefined
    )
      throw new Error("无法核实当前 Tab 及所属 workspace。请刷新状态。");
    return result.data.name;
  }
  if ((await read()) !== (expectedTitle ?? "-"))
    throw new Error("Tab 名称已在其他窗口中修改。请刷新状态。");
  try {
    const { stdout } = await cli([
      "agent",
      "update",
      agentId,
      "--name",
      title,
      "--json",
    ]);
    const result = JSON.parse(stdout);
    if (
      result.agentId !== agentId ||
      result.name !== title ||
      (await read()) !== title
    )
      throw new Error();
  } catch {
    throw new Error(
      "Paseo CLI 更新失败或无法确认 Tab 名称。请刷新状态后再操作。",
    );
  }
  return { title };
}
