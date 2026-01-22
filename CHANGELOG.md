# Changelog

All notable changes to this project will be documented in this file.

## [1.0.0] - 2026-01-22

### Added
- **Unified Server Architecture:** Combined Read and Write capabilities into `powerbi-native-mcp`.
- **Native Bridge:** Implemented `edge-js` based C# interop to bypass Group Policy execution blocks.
- **Local DLL Support:** Server now supports loading DAX Studio DLLs from a local `/bin` directory for self-contained execution.
- **Tools:**
    - `create_table_powerquery`: Create tables via M.
    - `set_table_visibility`: Toggle table IsHidden property.
    - `list_tables` / `list_columns`: Fast metadata inspection via TOM.
    - `execute_dax_query` / `export_to_excel`: Robust data export via `dscmd`.

### Fixed
- Resolved issue where `TabularEditor.exe` and `csc.exe` produced binaries were blocked by system security policies.
