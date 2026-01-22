
const fs = require('fs');
const path = require('path');

// Configuration
const DAX_STUDIO_PATH = process.env.DAXSTUDIO_PATH || "C:\\Program Files\\DAX Studio\\bin";
const TARGET_DIR = path.join(__dirname, '..', 'bin');
const FILES_TO_COPY = [
    "Microsoft.AnalysisServices.Tabular.dll",
    "Microsoft.AnalysisServices.Core.dll",
    "Microsoft.AnalysisServices.Tabular.Json.dll"
];

console.log("---------------------------------------------------------");
console.log("   Power BI Native MCP - DLL Setup Script");
console.log("---------------------------------------------------------");

// Ensure target dir exists
if (!fs.existsSync(TARGET_DIR)) {
    console.log(`Creating target directory: ${TARGET_DIR}`);
    fs.mkdirSync(TARGET_DIR, { recursive: true });
}

// Check source existence
let sourceFound = false;
let foundPath = DAX_STUDIO_PATH;

if (!fs.existsSync(DAX_STUDIO_PATH)) {
    // Try common alternatives? 
    console.warn(`⚠️  DAX Studio not found at: ${DAX_STUDIO_PATH}`);
    console.warn("Skipping automatic DLL copy. You must copy Microsoft.AnalysisServices.*.dll to ./bin/ manually.");
} else {
    sourceFound = true;
    console.log(`✅ Found DAX Studio at: ${DAX_STUDIO_PATH}`);
}

if (sourceFound) {
    let successCount = 0;
    FILES_TO_COPY.forEach(file => {
        const srcFile = path.join(foundPath, file);
        const destFile = path.join(TARGET_DIR, file);

        if (fs.existsSync(srcFile)) {
            try {
                fs.copyFileSync(srcFile, destFile);
                console.log(`   Copied: ${file}`);
                successCount++;
            } catch (e) {
                console.error(`   ❌ Failed to copy ${file}: ${e.message}`);
            }
        } else {
            console.warn(`   ⚠️  Missing file: ${srcFile}`);
        }
    });

    if (successCount === FILES_TO_COPY.length) {
        console.log("\n✅ Success! All required DLLs are installed.");
    } else {
        console.log(`\n⚠️  Partial success. ${successCount}/${FILES_TO_COPY.length} files copied.`);
    }
}

console.log("---------------------------------------------------------");
