// Commands that drive other tabs: from a sandboxed tab they would let the agent
// run things outside its sandbox.
const REFUSED = new Set(['tabs.send', 'tabs.keys', 'tabs.open']);

// Throws when a sandboxed caller asks for one of them. `sandboxed` comes from
// the Rust control server, never from the client.
export function refuseSandboxed(cmd, sandboxed) {
  if (sandboxed && REFUSED.has(cmd)) {
    throw new Error(`${cmd} isn't allowed from a sandboxed tab: it would reach outside the sandbox`);
  }
}
