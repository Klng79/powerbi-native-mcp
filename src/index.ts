#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { spawn, execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync, readFile, unlinkSync } from "fs";
import { join, dirname } from "path";
import { tmpdir } from "os";
import { createRequire } from "module";
import { fileURLToPath } from "url";

// Setup CommonJS require for edge-js
const require = createRequire(import.meta.url);
const edge = require("edge-js");

// --- CONFIGURATION ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DAXSTUDIO_PATH = process.env.DAXSTUDIO_PATH || "C:\\Program Files\\DAX Studio";
const DSCMD_PATH = join(DAXSTUDIO_PATH, "dscmd.exe");
// Use local bin folder relative to dist/index.js
const DLL_PATH = join(__dirname, "..", "bin") + "\\";

// --- NATIVE BRIDGE (EDGE-JS) SETUP ---
const REFERENCES = [
    DLL_PATH + "Microsoft.AnalysisServices.Tabular.dll",
    DLL_PATH + "Microsoft.AnalysisServices.Core.dll",
    DLL_PATH + "Microsoft.AnalysisServices.Tabular.Json.dll",
    "System.Runtime.dll",
    "System.Data.dll"
];

// C# Code for Native Operations
const CSHARP_CODE = `
using System;
using System.Threading.Tasks;
using Microsoft.AnalysisServices.Tabular; 

public class Startup {
    public async Task<object> Invoke(dynamic input) {
        string operation = (string)input.operation;
        int port = (int)input.port;
        string connectionString = "localhost:" + port;

        try {
            using(var server = new Server()) {
                server.Connect(connectionString);
                var db = server.Databases[0];
                var model = db.Model;

                switch(operation) {
                    case "create_table":
                        string tableName = (string)input.tableName;
                        string mCode = (string)input.mCode;
                        if (model.Tables.Contains(tableName)) {
                             return Task.FromResult<object>("Error: Table " + tableName + " already exists.");
                        }
                        var table = new Table() { Name = tableName };
                        model.Tables.Add(table);
                        var partition = new Partition() {
                            Name = "Partition",
                            Source = new MPartitionSource() { Expression = mCode }
                        };
                        table.Partitions.Add(partition);
                        model.SaveChanges();
                        return Task.FromResult<object>("Success: Created table " + tableName);

                    case "delete_table":
                        string delName = (string)input.tableName;
                        if (model.Tables.Contains(delName)) {
                            model.Tables.Remove(delName);
                            model.SaveChanges();
                            return Task.FromResult<object>("Success: Deleted table " + delName);
                        } else {
                            return Task.FromResult<object>("Error: Table " + delName + " not found.");
                        }

                    case "update_m_code":
                        string updName = (string)input.tableName;
                        string newCode = (string)input.mCode;
                        if (model.Tables.Contains(updName)) {
                            var t = model.Tables[updName];
                            if(t.Partitions.Count > 0) {
                                var mSource = t.Partitions[0].Source as MPartitionSource;
                                if (mSource != null) {
                                    mSource.Expression = newCode;
                                    model.SaveChanges();
                                    return Task.FromResult<object>("Success: Updated M code for " + updName);
                                } else {
                                    return Task.FromResult<object>("Error: First partition is not an M Partition.");
                                }
                            } else {
                                return Task.FromResult<object>("Error: Table has no partitions.");
                            }
                        } else {
                             return Task.FromResult<object>("Error: Table " + updName + " not found.");
                        }

                    case "list_tables_native":
                        var tables = new System.Collections.Generic.List<string>();
                        foreach(var t in model.Tables) {
                            tables.Add(t.Name);
                        }
                        return Task.FromResult<object>(string.Join(", ", tables));

                    case "list_columns_native":
                        string colTName = (string)input.tableName;
                        if (model.Tables.Contains(colTName)) {
                            var cols = new System.Collections.Generic.List<string>();
                            foreach(var c in model.Tables[colTName].Columns) {
                                cols.Add(c.Name);
                            }
                            return Task.FromResult<object>(string.Join(", ", cols));
                        } else {
                            return Task.FromResult<object>("Error: Table " + colTName + " not found.");
                        }

                    case "set_table_visibility":
                        string visName = (string)input.tableName;
                        bool isHidden = (bool)input.isHidden;
                        if (model.Tables.Contains(visName)) {
                            model.Tables[visName].IsHidden = isHidden;
                            model.SaveChanges();
                            return Task.FromResult<object>("Success: Set visibility for " + visName + " to IsHidden=" + isHidden);
                        } else {
                            return Task.FromResult<object>("Error: Table " + visName + " not found.");
                        }

                    default:
                        return Task.FromResult<object>("Unknown native operation: " + operation);
                }
            }
        } catch (Exception ex) {
            return Task.FromResult<object>("Error: " + ex.ToString());
        }
    }
}
`;

// Compile Bridge
let executeNative: any = null;
try {
    executeNative = edge.func({ source: CSHARP_CODE, references: REFERENCES });
} catch (e) {
    console.error("Failed to compile C# bridge. Native write operations will fail.", e);
}


// --- HELPER FUNCTIONS ---

interface InstanceInfo {
    port: number;
    type: 'powerbi' | 'excel' | 'unknown';
    name: string;
    processId: number;
}

function discoverInstances(): InstanceInfo[] {
    try {
        // Get all msmdsrv processes with their ports and parent process names
        const psScript = `
            Get-Process msmdsrv -ErrorAction SilentlyContinue | ForEach-Object {
                $pid = $_.Id
                $port = (Get-NetTCPConnection -OwningProcess $pid -ErrorAction SilentlyContinue | Where-Object { $_.State -eq 'Listen' } | Select-Object -First 1).LocalPort
                $parent = (Get-CimInstance Win32_Process -Filter "ProcessId=$pid" -ErrorAction SilentlyContinue).ParentProcessId
                $parentName = if ($parent) { (Get-Process -Id $parent -ErrorAction SilentlyContinue).ProcessName } else { 'unknown' }
                "$pid|$port|$parentName"
            }
        `;
        const cmd = `powershell -Command "${psScript.replace(/\n/g, ' ')}"`;
        const res = execSync(cmd, { encoding: 'utf8', windowsHide: true });

        const instances: InstanceInfo[] = [];
        const lines = res.trim().split('\n').filter(Boolean);

        for (const line of lines) {
            const [pidStr, portStr, parentName] = line.trim().split('|');
            const port = parseInt(portStr, 10);
            const processId = parseInt(pidStr, 10);

            if (!isNaN(port) && port > 0) {
                let type: 'powerbi' | 'excel' | 'unknown' = 'unknown';
                let name = `Analysis Services (Port ${port})`;

                if (parentName?.toLowerCase().includes('pbidesktop')) {
                    type = 'powerbi';
                    name = `Power BI Desktop (Port ${port})`;
                } else if (parentName?.toLowerCase().includes('excel')) {
                    type = 'excel';
                    name = `Excel Data Model (Port ${port})`;
                }

                instances.push({ port, type, name, processId });
            }
        }

        return instances;
    } catch {
        return [];
    }
}

function getDefaultPort(): number | null {
    const instances = discoverInstances();
    if (instances.length === 0) return null;
    // Prefer Power BI, then Excel, then any
    const pbi = instances.find(i => i.type === 'powerbi');
    if (pbi) return pbi.port;
    const excel = instances.find(i => i.type === 'excel');
    if (excel) return excel.port;
    return instances[0].port;
}

function buildConnectionArgs(port: number): string[] {
    return ["-s", `localhost:${port}`]; // Simple connection string for dscmd
}

// --- SERVER SETUP ---
const server = new Server(
    {
        name: "powerbi-native-mcp",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

// --- TOOLS DEFINITION ---
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            // --- READ TOOLS (DSCMD) ---
            {
                name: "execute_dax_query",
                description: "Execute a DAX query against the model and return results.",
                inputSchema: {
                    type: "object",
                    properties: { query: { type: "string" } },
                    required: ["query"]
                }
            },
            {
                name: "export_to_excel",
                description: "Execute a DAX query and export results to an Excel file.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: { type: "string" },
                        outputPath: { type: "string" }
                    },
                    required: ["query", "outputPath"]
                }
            },

            // --- WRITE TOOLS (NATIVE) ---
            {
                name: "create_table_powerquery",
                description: "Create a new table using Power Query (M) code.",
                inputSchema: {
                    type: "object",
                    properties: {
                        tableName: { type: "string" },
                        mCode: { type: "string", description: "The M code for the partition expression" }
                    },
                    required: ["tableName", "mCode"]
                }
            },
            {
                name: "delete_table",
                description: "Delete a table from the model.",
                inputSchema: {
                    type: "object",
                    properties: { tableName: { type: "string" } },
                    required: ["tableName"]
                }
            },
            {
                name: "update_partition_m_code",
                description: "Update the Power Query (M) code of an existing table.",
                inputSchema: {
                    type: "object",
                    properties: {
                        tableName: { type: "string" },
                        mCode: { type: "string" }
                    },
                    required: ["tableName", "mCode"]
                }
            },
            {
                name: "set_table_visibility",
                description: "Set the visibility (hidden status) of a table.",
                inputSchema: {
                    type: "object",
                    properties: {
                        tableName: { type: "string" },
                        isHidden: { type: "boolean" }
                    },
                    required: ["tableName", "isHidden"]
                }
            },

            // --- INSPECT TOOLS (NATIVE IS FASTER FOR METADATA) ---
            {
                name: "list_instances",
                description: "List all available Analysis Services instances (Power BI Desktop and Excel Data Models).",
                inputSchema: { type: "object", properties: {} }
            },
            {
                name: "list_tables",
                description: "List all tables in the model (Simple metadata list).",
                inputSchema: { type: "object", properties: { port: { type: "number", description: "Optional: specific port to connect to" } } }
            },
            {
                name: "list_columns",
                description: "List all columns in a specific table.",
                inputSchema: {
                    type: "object",
                    properties: {
                        tableName: { type: "string" },
                        port: { type: "number", description: "Optional: specific port to connect to" }
                    },
                    required: ["tableName"]
                }
            }
        ]
    };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params as any;

    // Handle list_instances separately (doesn't need a port)
    if (name === "list_instances") {
        const instances = discoverInstances();
        if (instances.length === 0) {
            return { content: [{ type: "text", text: "No Analysis Services instances found. Please open Power BI Desktop or Excel with a Data Model." }] };
        }
        const formatted = instances.map(i => `• ${i.name} [${i.type}]`).join('\n');
        return { content: [{ type: "text", text: `Found ${instances.length} instance(s):\n${formatted}` }] };
    }

    // Get port from args or auto-detect
    const port = args?.port || getDefaultPort();

    if (!port) {
        return { content: [{ type: "text", text: "Error: No Power BI Desktop or Excel Data Model instance found." }], isError: true };
    }

    // --- HANDLE NATIVE OPS (Write/Inspect) ---
    if (["create_table_powerquery", "delete_table", "update_partition_m_code", "set_table_visibility", "list_tables", "list_columns"].includes(name)) {
        if (!executeNative) {
            return { content: [{ type: "text", text: "Error: Native bridge failed to compile." }], isError: true };
        }

        let opName = "";
        // Map tool name to internal operation
        if (name === "create_table_powerquery") opName = "create_table";
        else if (name === "delete_table") opName = "delete_table";
        else if (name === "update_partition_m_code") opName = "update_m_code";
        else if (name === "set_table_visibility") opName = "set_table_visibility";
        else if (name === "list_tables") opName = "list_tables_native";
        else if (name === "list_columns") opName = "list_columns_native";

        const payload = { operation: opName, port: port, ...args };
        return new Promise((resolve) => {
            executeNative(payload, function (error: any, result: any) {
                if (error) resolve({ content: [{ type: "text", text: "Bridge Error: " + error }], isError: true });
                else resolve({ content: [{ type: "text", text: typeof result === 'object' ? JSON.stringify(result) : String(result) }] });
            });
        });
    }

    // --- HANDLE DSCMD OPS (Read/Export) ---
    if (["execute_dax_query", "export_to_excel"].includes(name)) {
        // Prepare dscmd arguments
        const connArgs = buildConnectionArgs(port);
        let cmdArgs = [...connArgs];

        // Create temp files for query
        const queryFile = join(tmpdir(), `query_${Date.now()}.dax`);
        writeFileSync(queryFile, args.query, 'utf8');

        if (name === "execute_dax_query") {
            // output to csv/json not natively supported by dscmd well without file, 
            // but dscmd has 'csv' command.
            const outFile = join(tmpdir(), `result_${Date.now()}.csv`);
            cmdArgs.push("csv", outFile, "-q", queryFile);

            try {
                execSync(`"${DSCMD_PATH}" ` + cmdArgs.join(' '), { windowsHide: true });

                // Read result
                if (existsSync(outFile)) {
                    // Just read first 10KB to avoid massive dumps? Or full read.
                    // For MCP we probably want full read but careful with size. 
                    // Let's read full text.
                    // Note: fs.readFile is async, prefer readFileSync
                    const content = require('fs').readFileSync(outFile, 'utf8');
                    try { unlinkSync(outFile); } catch { }
                    try { unlinkSync(queryFile); } catch { }
                    return { content: [{ type: "text", text: content }] };
                } else {
                    return { content: [{ type: "text", text: "No output generated." }] };
                }
            } catch (e: any) {
                return { content: [{ type: "text", text: "Error executing dscmd: " + e.message }], isError: true };
            }
        }

        else if (name === "export_to_excel") {
            const outFile = args.outputPath;
            cmdArgs.push("xlsx", outFile, "-q", queryFile);

            try {
                execSync(`"${DSCMD_PATH}" ` + cmdArgs.join(' '), { windowsHide: true });
                try { unlinkSync(queryFile); } catch { }
                return { content: [{ type: "text", text: `Successfully exported to ${outFile}` }] };
            } catch (e: any) {
                return { content: [{ type: "text", text: "Error exporting: " + e.message }], isError: true };
            }
        }
    }

    return { content: [{ type: "text", text: "Unknown tool: " + name }], isError: true };
});

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

main().catch(console.error);
