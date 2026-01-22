
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const INSTALL_DIR = "C:\\Program Files\\powerbi-native-mcp";
const DAX_STUDIO_PATH = process.env.DAXSTUDIO_PATH || "C:\\Program Files\\DAX Studio\\bin";
const SOURCE_DIR = path.join(__dirname, '..');

const FILES_TO_COPY = [
    "Microsoft.AnalysisServices.Tabular.dll",
    "Microsoft.AnalysisServices.Core.dll",
    "Microsoft.AnalysisServices.Tabular.Json.dll"
];

console.log("=========================================================");
console.log("   Power BI Native MCP - System Installer");
console.log("=========================================================");
console.log("");
console.log(`Install Directory: ${INSTALL_DIR}`);
console.log("");

// Check admin privileges (rough check by trying to create test file)
try {
    const testPath = path.join("C:\\Program Files", ".pbi-mcp-test");
    fs.writeFileSync(testPath, "test");
    fs.unlinkSync(testPath);
} catch (e) {
    console.error("❌ ERROR: This script requires Administrator privileges.");
    console.error("   Please run this command in an elevated terminal (Run as Administrator).");
    process.exit(1);
}

// Create install directory
console.log("Creating installation directory...");
if (!fs.existsSync(INSTALL_DIR)) {
    fs.mkdirSync(INSTALL_DIR, { recursive: true });
}
fs.mkdirSync(path.join(INSTALL_DIR, "bin"), { recursive: true });
fs.mkdirSync(path.join(INSTALL_DIR, "dist"), { recursive: true });

// Copy dist folder
console.log("Copying compiled files...");
const distSrc = path.join(SOURCE_DIR, "dist");
if (fs.existsSync(distSrc)) {
    fs.readdirSync(distSrc).forEach(file => {
        fs.copyFileSync(path.join(distSrc, file), path.join(INSTALL_DIR, "dist", file));
        console.log(`   Copied: dist/${file}`);
    });
} else {
    console.warn("⚠️  dist/ folder not found. Run 'npm run build' first!");
}

// Copy package.json (for reference)
fs.copyFileSync(path.join(SOURCE_DIR, "package.json"), path.join(INSTALL_DIR, "package.json"));
console.log("   Copied: package.json");

// Copy DLLs
console.log("Copying Microsoft Analysis Services DLLs...");
if (fs.existsSync(DAX_STUDIO_PATH)) {
    FILES_TO_COPY.forEach(file => {
        const srcFile = path.join(DAX_STUDIO_PATH, file);
        const destFile = path.join(INSTALL_DIR, "bin", file);
        if (fs.existsSync(srcFile)) {
            fs.copyFileSync(srcFile, destFile);
            console.log(`   Copied: bin/${file}`);
        } else {
            console.warn(`   ⚠️  Missing: ${file}`);
        }
    });
} else {
    console.warn("⚠️  DAX Studio not found. You must manually copy DLLs to:");
    console.warn(`   ${path.join(INSTALL_DIR, "bin")}`);
}

console.log("");
console.log("=========================================================");
console.log("✅ Installation Complete!");
console.log("");
console.log("To run the MCP server:");
console.log(`   node "${path.join(INSTALL_DIR, "dist", "index.js")}"`);
console.log("=========================================================");
