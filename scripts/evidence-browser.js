// Agent Coevolution: evidence run in a browser page.
//
// Paste into the developer console of a page whose origin may call the RPC endpoint.
// Set COMMIT to the repository commit to run, SHA256 to the expected digests of the
// fetched files, and DEPLOYER_KEY to a funded throwaway key. Progress is appended to
// window.coevolution.log; the result is window.coevolution.result (or .error).

const COMMIT = "<commit>";
const RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const DEPLOYER_KEY = "<0x...>";
const SHA256 = {
  // "scripts/evidence-core.mjs": "<hex>",
  // "deployments/build/client-abi.json": "<hex>",
  // "examples/case-4-failure-to-new-element/material-template.json": "<hex>", ...
};

const BASE = `https://raw.githubusercontent.com/garyyang-finchip/agent-coevolution/${COMMIT}/`;
async function fetchChecked(path) {
  const text = await (await fetch(BASE + path, { cache: "no-store" })).text();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
  if (SHA256[path] && SHA256[path] !== digest) throw new Error(`digest mismatch for ${path}: ${digest}`);
  return text;
}

window.coevolution = { log: [], result: null, error: null };
const { ethers } = await import("https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm");
const core = await import(URL.createObjectURL(new Blob([await fetchChecked("scripts/evidence-core.mjs")], { type: "text/javascript" })));
const artifacts = { abi: JSON.parse(await fetchChecked("deployments/build/client-abi.json")).abi };
for (const n of ["SessionModule", "CandidateModule", "StatementModule", "ViewModule", "AgentCoevolutionRegistry"]) {
  artifacts[n] = JSON.parse(await fetchChecked(`deployments/build/${n}.json`));
}
const case4Template = JSON.parse(await fetchChecked("examples/case-4-failure-to-new-element/material-template.json"));
core
  .runEvidence({
    ethers,
    provider: new ethers.JsonRpcProvider(RPC_URL),
    deployerKey: DEPLOYER_KEY,
    artifacts,
    case4Template,
    network: "sepolia",
    log: (...a) => window.coevolution.log.push(a.join(" ")),
  })
  .then((r) => (window.coevolution.result = r))
  .catch((e) => (window.coevolution.error = String(e && e.stack || e)));
