# Architecture: Power BI Native Bridge

## Overview
`powerbi-native-mcp` is a unified MCP server designed to overcome specific security and operational challenges in enterprise Power BI environments. It combines **Data Extraction** (via standard CLIs) and **Model Management** (via a custom native bridge).

## The Problem
Enterprise environments often enforce strict security policies:
1.  **Group Policy Blocks:** Arbitrary executables (like `TabularEditor.exe` or compiled C# binaries) are blocked from running in user profiles.
2.  **PowerShell Restrictions:** Constrained Language Mode prevents loading .NET assemblies via `[System.Reflection.Assembly]::LoadFile`.
3.  **No Registry Access:** Cannot register COM objects or install system-wide services.

## The Solution: Node.js Native Bridge
We leverage **`edge-js`**, a library that allows running C# / .NET code *in-process* within the Node.js runtime.

### How It Works
1.  **Host Process:** The server runs as a standard `node.exe` process (usually whitelisted).
2.  **DLL Loading:** Instead of spawning an external process, we load the official Microsoft Analysis Services DLLs (`Microsoft.AnalysisServices.Tabular.dll`) directly into the Node.js memory space.
3.  **In-Memory Compilation:** We pass C# source code as a string to `edge-js`, which compiles it into a CLR function using the loaded DLLs.
4.  **Execution:** The C# function connects to the local Power BI `localhost` port (via TOM) and performs operations like creating tables or editing partitions.

### Diagram
```mermaid
graph TD
    A[AI Assistant / MCP Client] -->|JSON-RPC| B(Node.js Server)
    subgraph "powerbi-native-mcp Process"
        B -->|edge-js| C[CLR / .NET Runtime]
        C -->|Load| D[Microsoft Analysis Services DLLs]
        C -->|Execute| E[C# Bridge Code]
        E -->|TOM API| F[Power BI Desktop]
    end
    F -->|localhost:port| G[(Local SSAS Instance)]
```

## Components

### 1. Read / Query Layer (`dscmd`)
*   **Role:** Heavy lifting for data export and read-only queries.
*   **Implementation:** Wraps `dscmd.exe` (from DAX Studio).
*   **Why:** `dscmd` is optimized for CSV/Excel export and VPAX generation better than custom C# scripts.

### 2. Write / Ops Layer (`Native Bridge`)
*   **Role:** Model metadata modification (Create/Delete/Edit).
*   **Implementation:** `src/index.ts` defines C# source code that uses TOM (Tabular Object Model).
*   **Why:** Allows fine-grained control over the model that CLI tools don't expose, without triggering security blocks.

## Dependencies

| Dependency | Purpose | Notes |
|------------|---------|-------|
| `edge-js` | .NET Interop | The core bridge technology. |
| `@modelcontextprotocol/sdk` | MCP Protocol | Handles JSON-RPC communication. |
| `Microsoft.AnalysisServices.*.dll` | TOM Library | **Must be copied manually** to `/bin` to avoid licensing issues in the repo. (Standard Microsoft Libraries). |

## Security Considerations
*   **Whitelisting:** Only the `powerbi-native-mcp` folder needs to be trusted.
*   **Scope:** The server runs locally and only connects to `localhost` Power BI instances. It does NOT make external network requests (except typical MCP communication).
