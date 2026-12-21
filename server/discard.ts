import { execCommand } from "@getpaseo/plugin/server";

// The plugin API can only archive an agent, and archived agents stay in the
// agent history. The Paseo CLI can hard-delete it; PASEO_CLI is set by the
// desktop app for the daemon and its plugins. Archive is the fallback.
export async function discard(
  agent: { id: string; archive(): Promise<unknown> },
  exec = execCommand,
) {
  try {
    await exec(
      process.env.PASEO_CLI?.trim() || "paseo",
      ["agent", "delete", agent.id],
      { timeout: 15000 },
    );
  } catch {
    await agent.archive().catch(() => {
      /* Generation outcome matters more than cleanup of the helper Tab. */
    });
  }
}
