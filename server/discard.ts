import { execCommand } from "@getpaseo/plugin/server";
import { verifiedCli } from "./cli";
import type { DiscardAgent } from "../shared/model";

// The plugin API can only archive an agent, and archived agents stay in the
// agent history. The Paseo CLI can hard-delete it; PASEO_CLI is set by the
// desktop app for the daemon and its plugins. Archive is the fallback.
export async function discard(
  agent: Parameters<DiscardAgent>[0],
  exec = execCommand,
) {
  try {
    if (agent.address?.agentId !== agent.id) throw new Error();
    const cli = await verifiedCli(agent.address.serverId, exec);
    await cli(["agent", "delete", agent.id]);
  } catch {
    await agent.archive().catch(() => {
      /* Generation outcome matters more than cleanup of the helper Tab. */
    });
  }
}
