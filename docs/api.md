# API Reference (MCP Tools)

This server exposes the following tools via the Model Context Protocol.

## Read Operations

### `execute_dax_query`
Executes a DAX query against the active Power BI model and returns the result as CSV text.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `query` | string | Yes | The DAX query to execute (e.g., `EVALUATE 'Customer'`). |

**Example:**
```json
{
  "name": "execute_dax_query",
  "arguments": {
    "query": "EVALUATE TOPN(5, 'Customer')"
  }
}
```

### `export_to_excel`
Executes a DAX query and saves the results directly to an Excel (.xlsx) file.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `query` | string | Yes | The DAX query to source data. |
| `outputPath` | string | Yes | Absolute path for the output file (e.g., `C:\Data\Output.xlsx`). |

---

## Model Operations (Native Bridge)

### `create_table_powerquery`
Creates a new table in the model using a Power Query (M) expression.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `tableName` | string | Yes | Name of the new table. Must be unique. |
| `mCode` | string | Yes | The full Power Query M expression (e.g., `let Source = ... in Source`). |

**Example:**
```json
{
  "name": "create_table_powerquery",
  "arguments": {
    "tableName": "MyTable",
    "mCode": "let Source = #table({\"ID\"}, {{1}}) in Source"
  }
}
```

### `delete_table`
Deletes a table from the model. **Destructive Operation.**

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `tableName` | string | Yes | Name of the table to delete. |

### `update_partition_m_code`
Updates the M code for an existing table's default partition.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `tableName` | string | Yes | Target table name. |
| `mCode` | string | Yes | New M code expression. |

### `set_table_visibility`
Hides or unhides a table in the Report View.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `tableName` | string | Yes | Target table name. |
| `isHidden` | boolean | Yes | `true` to hide, `false` to show. |

---

## Metadata Inspection

### `list_tables`
Lists all tables in the model (Native implementation).

**Returns:**
A comma-separated string of table names.

### `list_columns`
Lists all columns in a specific table.

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `tableName` | string | Yes | The table to inspect. |
