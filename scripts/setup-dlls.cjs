
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

// Configuration
const DAX_STUDIO_PATH = process.env.DAXSTUDIO_PATH || "C:\\Program Files\\DAX Studio\\bin";
const TARGET_DIR = path.join(__dirname, '..', 'bin');
const FILES_TO_COPY = [
    "Microsoft.AnalysisServices.Tabular.dll",
    "Microsoft.AnalysisServices.Core.dll",
    "Microsoft.AnalysisServices.Tabular.Json.dll"
];

// NuGet package info
const NUGET_PACKAGE = "Microsoft.AnalysisServices.retail.amd64";
const NUGET_VERSION = "19.84.1"; // Stable version
const NUGET_URL = `https://www.nuget.org/api/v2/package/${NUGET_PACKAGE}/${NUGET_VERSION}`;

console.log("---------------------------------------------------------");
console.log("   Power BI Native MCP - DLL Setup Script");
console.log("---------------------------------------------------------");

// Ensure target dir exists
if (!fs.existsSync(TARGET_DIR)) {
    console.log(`Creating target directory: ${TARGET_DIR}`);
    fs.mkdirSync(TARGET_DIR, { recursive: true });
}

// Check if DLLs already exist
const allExist = FILES_TO_COPY.every(file => fs.existsSync(path.join(TARGET_DIR, file)));
if (allExist) {
    console.log("✅ DLLs already present in bin/. Skipping setup.");
    console.log("---------------------------------------------------------");
    process.exit(0);
}

// Try local DAX Studio first
let sourceFound = false;
if (fs.existsSync(DAX_STUDIO_PATH)) {
    console.log(`✅ Found DAX Studio at: ${DAX_STUDIO_PATH}`);
    sourceFound = true;

    let successCount = 0;
    FILES_TO_COPY.forEach(file => {
        const srcFile = path.join(DAX_STUDIO_PATH, file);
        const destFile = path.join(TARGET_DIR, file);
        if (fs.existsSync(srcFile)) {
            try {
                fs.copyFileSync(srcFile, destFile);
                console.log(`   Copied: ${file}`);
                successCount++;
            } catch (e) {
                console.error(`   ❌ Failed to copy ${file}: ${e.message}`);
            }
        }
    });

    if (successCount === FILES_TO_COPY.length) {
        console.log("\n✅ Success! All DLLs copied from DAX Studio.");
        console.log("---------------------------------------------------------");
        process.exit(0);
    }
}

// Fallback: Download from NuGet
console.log("");
console.log("📦 DAX Studio not found. Downloading from NuGet...");
console.log(`   Package: ${NUGET_PACKAGE} v${NUGET_VERSION}`);

const tempDir = path.join(__dirname, '..', '.nuget-temp');
const nupkgPath = path.join(tempDir, 'package.nupkg');

if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
}

function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            // Handle redirects
            if (response.statusCode === 301 || response.statusCode === 302) {
                downloadFile(response.headers.location, dest).then(resolve).catch(reject);
                return;
            }
            if (response.statusCode !== 200) {
                reject(new Error(`HTTP ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', (err) => {
            fs.unlinkSync(dest);
            reject(err);
        });
    });
}

async function extractNupkg() {
    // .nupkg is a ZIP file - use PowerShell to extract
    const extractDir = path.join(tempDir, 'extracted');
    if (!fs.existsSync(extractDir)) {
        fs.mkdirSync(extractDir, { recursive: true });
    }

    try {
        // Use PowerShell Expand-Archive
        execSync(`powershell -Command "Expand-Archive -Path '${nupkgPath}' -DestinationPath '${extractDir}' -Force"`, {
            windowsHide: true,
            stdio: 'pipe'
        });
        return extractDir;
    } catch (e) {
        throw new Error(`Failed to extract nupkg: ${e.message}`);
    }
}

async function main() {
    try {
        console.log("   Downloading package...");
        await downloadFile(NUGET_URL, nupkgPath);
        console.log("   ✅ Download complete");

        console.log("   Extracting DLLs...");
        const extractDir = await extractNupkg();

        // DLLs are in lib/net45/ or similar folder
        const libDir = path.join(extractDir, 'lib');
        let dllSourceDir = null;

        if (fs.existsSync(libDir)) {
            const frameworks = fs.readdirSync(libDir);
            // Prefer net45, net461, or any available
            for (const fw of ['net45', 'net461', 'netstandard2.0', ...frameworks]) {
                const fwPath = path.join(libDir, fw);
                if (fs.existsSync(fwPath)) {
                    dllSourceDir = fwPath;
                    break;
                }
            }
        }

        if (!dllSourceDir) {
            throw new Error("Could not find DLLs in NuGet package");
        }

        console.log(`   Found DLLs in: ${path.basename(dllSourceDir)}`);

        // Copy DLLs
        let copied = 0;
        FILES_TO_COPY.forEach(file => {
            const srcFile = path.join(dllSourceDir, file);
            const destFile = path.join(TARGET_DIR, file);
            if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, destFile);
                console.log(`   Copied: ${file}`);
                copied++;
            } else {
                // Try to find in subdirectories
                const allFiles = fs.readdirSync(dllSourceDir);
                const match = allFiles.find(f => f.toLowerCase() === file.toLowerCase());
                if (match) {
                    fs.copyFileSync(path.join(dllSourceDir, match), destFile);
                    console.log(`   Copied: ${file}`);
                    copied++;
                }
            }
        });

        // Cleanup temp files
        fs.rmSync(tempDir, { recursive: true, force: true });

        if (copied > 0) {
            console.log(`\n✅ Success! ${copied} DLLs downloaded from NuGet.`);
        } else {
            console.log("\n⚠️  Could not find all required DLLs in NuGet package.");
            console.log("   Please manually copy Microsoft.AnalysisServices.*.dll to ./bin/");
        }

    } catch (error) {
        console.error(`\n❌ Download failed: ${error.message}`);
        console.log("\n📋 Manual Setup Required:");
        console.log("   1. Download Microsoft.AnalysisServices.Tabular from NuGet:");
        console.log("      https://www.nuget.org/packages/Microsoft.AnalysisServices.retail.amd64");
        console.log("   2. Extract and copy DLLs to ./bin/");

        // Cleanup
        try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { }
    }
}

main().then(() => {
    console.log("---------------------------------------------------------");
});
