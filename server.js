import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { execFile } from "child_process";
import basicAuth from "basic-auth";
import cors from "cors";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 10000;
const HOST = '0.0.0.0';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DOWNLOAD_DIR = path.join(__dirname, "downloads");

const YT_DLP_BIN = process.env.YT_DLP_BIN || "yt-dlp";
const YT_DLP_JS_RUNTIMES = process.env.YT_DLP_JS_RUNTIMES || "";
const FFMPEG_LOCATION = process.env.FFMPEG_LOCATION || "";
const COOKIES_FROM_BROWSER = process.env.COOKIES_FROM_BROWSER || "";

if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function auth(req, res, next) {
  const user = basicAuth(req);
  const USER = process.env.APP_USER || "admin";
  const PASS = process.env.APP_PASS || "123456";

  if (!user || user.name !== USER || user.pass !== PASS) {
    res.set("WWW-Authenticate", 'Basic realm="Private Downloader"');
    return res.status(401).send("Authentication required.");
  }

  next();
}

function buildBaseArgs() {
  const args = [];

  if (YT_DLP_JS_RUNTIMES) {
    args.push("--js-runtimes", YT_DLP_JS_RUNTIMES);
  }

  if (FFMPEG_LOCATION) {
    args.push("--ffmpeg-location", FFMPEG_LOCATION);
  }

  if (COOKIES_FROM_BROWSER) {
    args.push("--cookies-from-browser", COOKIES_FROM_BROWSER);
  }

  return args;
}

function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    execFile(YT_DLP_BIN, args, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || stdout || error.message));
      }
      resolve(stdout);
    });
  });
}

function extractHeight(format) {
  if (Number(format?.height) > 0) {
    return Number(format.height);
  }

  if (typeof format?.format_note === "string") {
    const m = format.format_note.match(/(\d{3,4})p/i);
    if (m) return Number(m[1]);
  }

  if (typeof format?.resolution === "string") {
    const m = format.resolution.match(/(\d+)x(\d+)/);
    if (m) return Number(m[2]);
  }

  return 0;
}

function getVideoOptionsFromFormats(formats = []) {
  const map = new Map();

  for (const f of formats) {
    const hasVideo = f?.vcodec && f.vcodec !== "none";
    if (!hasVideo) continue;

    const height = extractHeight(f);
    if (!height) continue;

    const value = String(height);
    const label = `${height}p`;
    const ext = f?.ext || "";

    if (!map.has(value)) {
      map.set(value, { value, label, ext });
      continue;
    }

    const prev = map.get(value);

    if (prev.ext !== "mp4" && ext === "mp4") {
      map.set(value, { value, label, ext });
    }
  }

  return [...map.values()]
    .sort((a, b) => Number(b.value) - Number(a.value))
    .map(({ value, label }) => ({ value, label }));
}


function buildVideoFormatSelector(videoQuality) {
  if (!videoQuality || videoQuality === "best") {
    return 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b';
  }

  const q = parseInt(videoQuality, 10);
  if (!Number.isFinite(q) || q <= 0) {
    return 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b';
  }

  return `bv*[height<=${q}][ext=mp4]+ba[ext=m4a]/b[height<=${q}][ext=mp4]/bv*[height<=${q}]+ba/b[height<=${q}]`;
}

function buildAudioQualityValue(audioQuality) {
  if (!audioQuality || audioQuality === "best") {
    return "0";
  }

  const allowed = new Set(["128", "192", "320"]);
  if (!allowed.has(String(audioQuality))) {
    return "0";
  }

  return `${audioQuality}K`;
}

app.post("/api/info", auth, async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: "Thiếu URL" });
    }

    const output = await runYtDlp([
      ...buildBaseArgs(),
      "-J",
      "--no-warnings",
      "--no-playlist",
      url
    ]);

    const parsed = JSON.parse(output);
    const info = Array.isArray(parsed?.entries) && parsed.entries.length
      ? parsed.entries[0]
      : parsed;

    return res.json({
      title: info.title,
      duration: info.duration,
      uploader: info.uploader,
      thumbnail: info.thumbnail,
      webpage_url: info.webpage_url,
      videoOptions: getVideoOptionsFromFormats(info.formats || [])
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/download", auth, async (req, res) => {
  try {
    const { url, mode, videoQuality, audioQuality } = req.body;

    if (!url) {
      return res.status(400).json({ error: "Thiếu URL" });
    }

    const stamp = Date.now();
    const outTpl = path.join(DOWNLOAD_DIR, `${stamp}.%(ext)s`);

    const args = [
      ...buildBaseArgs(),
      "--no-playlist",
      "--windows-filenames",
      "-o", outTpl
    ];

    if (mode === "audio") {
      args.push(
        "-x",
        "--audio-format", "mp3",
        "--audio-quality", buildAudioQualityValue(audioQuality)
      );
    } else {
      args.push(
        "-f", buildVideoFormatSelector(videoQuality),
        "--merge-output-format", "mp4"
      );
    }

    args.push(url);

    await runYtDlp(args);

    const files = fs.readdirSync(DOWNLOAD_DIR)
      .filter((f) => f.startsWith(String(stamp)))
      .sort((a, b) => {
        const aTime = fs.statSync(path.join(DOWNLOAD_DIR, a)).mtimeMs;
        const bTime = fs.statSync(path.join(DOWNLOAD_DIR, b)).mtimeMs;
        return bTime - aTime;
      });

    if (!files.length) {
      return res.status(500).json({ error: "Không tìm thấy file tải về" });
    }

    const fileName = files[0];

    return res.json({
      success: true,
      fileName,
      downloadUrl: `/download-file/${encodeURIComponent(fileName)}`
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get("/download-file/:fileName", auth, (req, res) => {
  const rawName = req.params.fileName || "";
  const fileName = path.basename(rawName);
  const filePath = path.join(DOWNLOAD_DIR, fileName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send("File không tồn tại");
  }

  return res.download(filePath, fileName);
});

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});