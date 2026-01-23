# Power BI Native MCP Server

> An Enterprise-grade Model Context Protocol (MCP) server for Power BI, designed to run in restricted environments.

**powerbi-native-mcp** is a specialized server that allows AI assistants (like Claude, Cursor, or specialized agents) to interact directly with local Power BI Desktop models. It relies on a unique **Native Bridge** technology to bypass common corporate security restrictions.

## Quick Start (Development)
1.  **Clone:** `git clone https://github.com/Klng79/powerbi-native-mcp.git`
2.  **Install:** `npm install` *(Microsoft Analysis Services DLLs are automatically copied if available)*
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
    *   **Read:** Fast data export and DAX query execution.
    *   **Write:** Direct TOM usage for creating/editing tables and partitions.
*   **📦 Self-Contained:** Runs entirely within the Node.js process using local Microsoft Analysis Services DLLs.
*   **🔗 Multi-Instance:** Connects to both **Power BI Desktop** and **Excel Data Models** (Power Pivot).

See [ROADMAP.md](./ROADMAP.md) for planned features.

## Prerequisites

*   **Power BI Desktop** must be running with a model open.
*   **Microsoft Analysis Services DLLs** - Automatically obtained during install:
    1. Copied from local DAX Studio (if installed), OR
    2. Downloaded automatically from NuGet

## Usage Examples

Once connected to your AI assistant, you can use natural language to interact with your Power BI model:

### 📊 Query Data
```
"Show me the top 10 customers by sales"
"Run this DAX query: EVALUATE TOPN(5, 'Products', [Total Sales])"
"Export all sales data from 2024 to Excel"
```

### 📋 List & Inspect
```
"List all tables in my Power BI model"
"What columns are in the Customer table?"
"Show me the structure of the Sales table"
```

### ➕ Create Tables
```
"Create a new table called 'RegionalSales' that groups sales by region"
"Add a table from Excel file W:\Data\inventory.xlsx"
"Create a calculated table with this M code: let Source = Sales, Grouped = Table.Group(Source, {\"Region\"}, {{\"Total\", each List.Sum([Amount])}}) in Grouped"
```

### ✏️ Edit Tables
```
"Update the Power Query for 'Products' table to filter only active items"
"Change the M code for 'Customers' to include the new address column"
"Modify the source of 'Sales' table to point to the new database"
```

### 🗑️ Delete Tables
```
"Delete the 'TempData' table"
"Remove the 'OldCustomers' table from the model"
```

### 👁️ Visibility
```
"Hide the 'HelperTable' from report view"
"Make the 'Metrics' table visible again"
```

## Documentation

*   [API Reference](./docs/api.md) - Detailed guide to all tools.
*   [Architecture](./docs/architecture.md) - How the Native Bridge works.
*   [Changelog](./CHANGELOG.md) - Version history.

## License

MIT
