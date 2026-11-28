#!/usr/bin/env node
/**
 * reposcope-mcp
 * Node CLI launcher delegating to the Python MCP server (or scaffold CLI).
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const pythonCmd = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");

// Allow zero-install execution directly from a RepoScope checkout
const env = { ...process.env };
const repoRoot = path.resolve(__dirname, "../../..");
const backendDir = path.join(repoRoot, "backend");
if (fs.existsSync(path.join(backendDir, "mcp_server", "server.py"))) {
  const sep = process.platform === "win32" ? ";" : ":";
  const extra = [backendDir, repoRoot].join(sep);
  env.PYTHONPATH = env.PYTHONPATH ? `${extra}${sep}${env.PYTHONPATH}` : extra;
}

const isScaffold = args[0] === "scaffold";
const pyArgs = isScaffold
  ? ["-m", "cli.main", ...args]
  : ["-m", "mcp_server.server", ...args];

const child = spawn(pythonCmd, pyArgs, {
  stdio: "inherit",
  env,
});

child.on("error", (err) => {
  console.error(`[reposcope-mcp] Failed to spawn Python runtime: ${err.message}`);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
