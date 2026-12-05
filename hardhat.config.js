// Hardhat 3 configuration: runs the same Foundry-style Solidity tests as `forge test`.
// Set SOLC_PATH to a local soljson.js (e.g. node_modules/solc/soljson.js) to avoid downloads.
import { defineConfig } from "hardhat/config";

const compiler = {
  version: "0.8.28",
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun", viaIR: true },
};
if (process.env.SOLC_PATH) compiler.path = process.env.SOLC_PATH;

export default defineConfig({
  paths: { sources: "./contracts", tests: { solidity: "./test" } },
  solidity: compiler,
  test: { solidity: { fuzz: { runs: 64 } } },
});
