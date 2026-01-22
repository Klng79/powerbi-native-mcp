# Power BI Native MCP Server

> An Enterprise-grade Model Context Protocol (MCP) server for Power BI, designed to run in restricted environments.

**powerbi-native-mcp** is a specialized server that allows AI assistants (like Claude, Cursor, or specialized agents) to interact directly with local Power BI Desktop models. It relies on a unique **Native Bridge** technology to bypass common corporate security restrictions.

## Quick Start
1.  **Clone:** `git clone https://github.com/Klng79/powerbi-native-mcp.git`
2.  **Install:** `npm install`
3.  **Setup DLLs:** Copy `Microsoft.AnalysisServices.*.dll` (TOM libraries) to `./bin/`. You can find these in many SQL Server tools (SSMS, SSDT, Tabular Editor, or DAX Studio).
4.  **Build:** `npm run build`
5.  **Run:** `node dist/index.js`

## Features

*   **🛡️ Security Bypass:** Uses in-process DLL loading (`edge-js`) to avoid spawning blocked `.exe` or PowerShell scripts.
*   **⚡ Dual Mode:**
    *   **Read:** Fast data export using `dscmd`.
    *   **Write:** Direct TOM usage for creating/editing tables and partitions.
*   **📦 Self-Contained:** Runs entirely within the Node.js process using local Microsoft Analysis Services DLLs.

## Configuration

| Environment Variable | Description | Default |
|----------------------|-------------|---------|
| `DAXSTUDIO_PATH` | Path to DAX Studio install (for `dscmd`) | `C:\Program Files\DAX Studio` |

## Documentation

*   [API Reference](./docs/api.md) - Detailed guide to all tools.
*   [Architecture](./docs/architecture.md) - How the Native Bridge works.
*   [Changelog](./CHANGELOG.md) - Version history.

## License

MIT
