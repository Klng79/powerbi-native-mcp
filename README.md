# Power BI Native MCP Server

An Enterprise-grade Model Context Protocol (MCP) server for Power BI, designed to run in restricted environments.

**Key Features:**
*   **Native Bridge:** Uses `edge-js` to load `Microsoft.AnalysisServices.Tabular.dll` directly into Node.js, bypassing Group Policy restrictions on foreign executables.
*   **Dual Mode:** Supports both **Querying** (DAX) and **Model Operations** (Create/Delete Tables, Edit Power Query).
*   **Self-Contained:** Can run with a local copy of DAX Studio DLLs.

## Prerequisites

1.  **Node.js** (v18 or higher)
2.  **Power BI Desktop** (Running and connected to a model)
3.  **DAX Studio** (Installed, or just its DLLs)

## Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/Klng79/powerbi-native-mcp.git
    cd powerbi-native-mcp
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  **Setup DLLs:**
    This server requires Microsoft Analysis Services DLLs to function.
    *   Create a `bin` folder in the root directory: `mkdir bin`
    *   Copy the following files from your DAX Studio installation (usually `C:\Program Files\DAX Studio\bin`) into `powerbi-native-mcp/bin`:
        *   `Microsoft.AnalysisServices.Tabular.dll`
        *   `Microsoft.AnalysisServices.Core.dll`
        *   `Microsoft.AnalysisServices.Tabular.Json.dll`

4.  Build the server:
    ```bash
    npm run build
    ```

## Usage

Configure your MCP Client (e.g., Claude, Cursor) to run the server:

```json
{
  "mcpServers": {
    "powerbi": {
      "command": "node",
      "args": ["/path/to/powerbi-native-mcp/dist/index.js"]
    }
  }
}
```

## Available Tools

*   `execute_dax_query`: Run DAX queries.
*   `export_to_excel`: Export query results.
*   `create_table_powerquery`: Create tables using M code.
*   `list_tables`: List all tables in the model.
*   `list_columns`: List columns for a specific table.

## License
MIT
