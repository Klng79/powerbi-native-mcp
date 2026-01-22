# Power BI Native MCP Server

> An Enterprise-grade Model Context Protocol (MCP) server for Power BI, designed to run in restricted environments.

**powerbi-native-mcp** is a specialized server that allows AI assistants (like Claude, Cursor, or specialized agents) to interact directly with local Power BI Desktop models. It relies on a unique **Native Bridge** technology to bypass common corporate security restrictions.

## Quick Start (Development)
1.  **Clone:** `git clone https://github.com/Klng79/powerbi-native-mcp.git`
2.  **Install:** `npm install` *(DLLs are automatically copied from DAX Studio if installed)*
3.  **Build:** `npm run build`
4.  **Run:** `node dist/index.js`

## System Installation (Production)
To install to `C:\Program Files\powerbi-native-mcp\`:
1.  Complete the Quick Start steps above (clone, install, build).
2.  Open **Administrator Command Prompt** or **PowerShell (Admin)**.
3.  Run: `npm run install-global`

This will copy all files to `C:\Program Files\powerbi-native-mcp\` including DLLs.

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
