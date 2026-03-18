# AWP MCP Server

**Give your AI assistant native knowledge of the Agent Web Protocol.**

This MCP server provides Claude Code (and any MCP-compatible AI tool) with direct access to the AWP specification, a validator, and a generator for agent.json files.

## Install

Add to your Claude Code MCP configuration (`~/.claude/mcp.json`):

```json
{
  "mcpServers": {
    "awp": {
      "command": "npx",
      "args": ["@agentwebprotocol/mcp-server"]
    }
  }
}
```

Restart Claude Code. Your assistant now has these tools:

## Tools

| Tool | Description |
|------|-------------|
| `awp_get_spec` | Get the full AWP specification |
| `awp_validate` | Validate an agent.json file |
| `awp_generate` | Generate an agent.json from parameters |
| `awp_examples` | Get example agent.json files |
| `awp_quickstart` | Step-by-step implementation guide |

## Usage

Once installed, just ask Claude Code naturally:

- "Generate an agent.json for my API"
- "Validate my agent.json"
- "What fields does agent.json support?"
- "Make my site agent-ready"

## Links

- [AWP Specification](https://agentwebprotocol.org/spec)
- [Quick Start Generator](https://agentwebprotocol.org/quickstart)
- [Validator](https://agent-json.org/validate)
- [GitHub](https://github.com/agentwebprotocol/spec)

## License

MIT
