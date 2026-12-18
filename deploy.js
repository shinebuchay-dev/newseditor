import FtpDeploy from "ftp-deploy";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const ftpDeploy = new FtpDeploy();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const config = {
    user: process.env.FTP_USER,
    // Password optional, prompted if none given
    password: process.env.FTP_PASSWORD,
    host: process.env.FTP_HOST || "ftp.hostinger.com",
    port: 21,
    localRoot: path.join(__dirname, "dist"),
    remoteRoot: "/public_html/", // Adjust if needed, e.g., /domains/yourdomain/public_html/
    include: ["*", "**/*"],      // Upload everything
    exclude: [
        "dist/**/*.map",
        "node_modules/**",
        ".git/**",
        ".env"
    ],
    deleteRemote: false,
    forcePasv: true,
    sftp: false,
    secure: true, // Try secure FTPS
    secureOptions: {
        rejectUnauthorized: false // Allow self-signed certs (common for shared hosting)
    }
};

async function deploy() {
    if (!config.user || !config.password) {
        console.error("❌ Error: FTP Credentials missing. Please create a .env file with FTP_USER and FTP_PASSWORD.");
        process.exit(1);
    }

    console.log("🚀 Starting Deployment to Hostinger...");
    console.log(`📡 Host: ${config.host} | User: ${config.user}`);

    try {
        const res = await ftpDeploy.deploy(config);
        console.log("✅ Finished uploading " + res.uploadedCount + " files!");
    } catch (err) {
        console.error("❌ Deployment Failed:", err.message);
    }
}

deploy();
