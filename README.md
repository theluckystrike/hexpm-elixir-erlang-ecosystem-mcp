# Hex.pm Elixir and Erlang package registry MCP server

Live Hex.pm API package intelligence for Elixir, Phoenix, and Erlang/OTP search, package metadata, release dependencies, retirement audits, and popularity rankings over Model Context Protocol (MCP). BEAM engineering and security teams can inspect packages with zero API keys and zero sign-up. It works out of the box.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://hexpm-elixir-erlang-ecosystem-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_hex_packages` | Search the Hex.pm catalog by keyword with download metrics and licenses |
| `get_hex_package` | Fetch package metadata, download counts, owners, links, and recent release history |
| `get_release_details` | Inspect a specific release for SHA256 checksum, Elixir constraint, build tools, and dependencies |
| `check_retired_releases` | Audit retired releases and security advisories or check a single release version |
| `get_popular_hex_packages` | List top Hex.pm packages by total downloads, recent downloads, or recent updates |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "hexpm-elixir-erlang-ecosystem": {
      "url": "https://hexpm-elixir-erlang-ecosystem-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run this server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `hex.pm/api/` with a polite `User-Agent` header (`mcpstamp-hexpm/1.0 (hello@mcpstamp.com)`) and automatic retry on transient network or 5xx faults. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream errors don't stick in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates protocol version `2026-07-28` down to the SDK version cleanly.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.hexpm-elixir-mcp) with hosted commercial servers and priority endpoints.
