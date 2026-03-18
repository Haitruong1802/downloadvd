const urlEl = document.getElementById("url");
const resultEl = document.getElementById("result");
const infoBtn = document.getElementById("infoBtn");
const videoBtn = document.getElementById("videoBtn");
const audioBtn = document.getElementById("audioBtn");
const videoQualityEl = document.getElementById("videoQuality");
const audioQualityEl = document.getElementById("audioQuality");
const loadingOverlay = document.getElementById("loadingOverlay");
const loadingTextEl = document.getElementById("loadingText");
const pasteBtn = document.getElementById("pasteBtn");

const buttons = [infoBtn, videoBtn, audioBtn];
const buttonLabelMap = new Map(
  buttons.map((btn) => [btn, btn.textContent])
);

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeUrl(raw = "") {
  return raw.trim();
}

function setLoading(show, text = "Đang xử lý...") {
  loadingTextEl.textContent = text;
  loadingOverlay.classList.toggle("hidden", !show);
}

async function pasteFromClipboard() {
  try {
    pasteBtn.disabled = true;
    pasteBtn.textContent = "Đang dán...";

    const text = await navigator.clipboard.readText();
    const value = normalizeUrl(text || "");

    if (!value) {
      pasteBtn.textContent = "Trống";
      setTimeout(() => {
        pasteBtn.textContent = "Dán";
        pasteBtn.disabled = false;
      }, 900);
      return;
    }

    urlEl.value = value;
    urlEl.focus();
    handleInfo();

    pasteBtn.textContent = "Đã dán";
    setTimeout(() => {
      pasteBtn.textContent = "Dán";
      pasteBtn.disabled = false;
    }, 900);
  } catch (error) {
    pasteBtn.textContent = "Không được";

    setTimeout(() => {
      pasteBtn.textContent = "Dán";
      pasteBtn.disabled = false;
    }, 1200);

    showError("Trình duyệt không cho đọc clipboard tự động. Hãy bấm giữ và dán thủ công.");
  }
}

function setVideoOptions(options = []) {
  const currentValue = videoQualityEl.value || "best";

  videoQualityEl.innerHTML = `
    <option value="best">Tự động tốt nhất</option>
  `;

  if (!Array.isArray(options) || !options.length) {
    return;
  }

  options.forEach((item) => {
    if (!item?.value || !item?.label) return;

    const opt = document.createElement("option");
    opt.value = item.value;
    opt.textContent = item.label;
    videoQualityEl.appendChild(opt);
  });

  const hasCurrent = [...videoQualityEl.options].some((o) => o.value === currentValue);
  videoQualityEl.value = hasCurrent ? currentValue : "best";
}

function getPlatformName(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();

    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      return "YouTube";
    }
    if (host.includes("tiktok.com")) {
      return "TikTok";
    }
    if (host.includes("pinterest.com") || host.includes("pin.it")) {
      return "Pinterest";
    }
    return "Link";
  } catch {
    return "Link";
  }
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function formatDuration(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return "Không rõ";

  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setButtonsBusy(isBusy, currentButton = null, loadingText = "Đang xử lý...") {
  buttons.forEach((btn) => {
    btn.disabled = isBusy;
    btn.classList.remove("is-loading");
    btn.textContent = buttonLabelMap.get(btn);
  });

  if (isBusy && currentButton) {
    currentButton.classList.add("is-loading");
    currentButton.textContent = loadingText;
  }
}

function showPlaceholder(text = "Đang xử lý dữ liệu...") {
  resultEl.innerHTML = `
    <div class="card">
      <div class="placeholder">
        <div class="row"></div>
        <div class="row"></div>
        <div class="row"></div>
        <div class="row"></div>
      </div>
      <div class="helper">${escapeHtml(text)}</div>
    </div>
  `;
}

function showInitState() {
  resultEl.innerHTML = `
    <div class="card">
      <div class="notice-title">Sẵn sàng tải video</div>
      <div class="notice-text">
        Dán link rồi chọn chất lượng video hoặc mp3 trước khi tải.
      </div>
      <div class="helper">
        Bấm <strong>Enter</strong> để lấy thông tin nhanh.
      </div>
    </div>
  `;
}

function showError(message) {
  resultEl.innerHTML = `
    <div class="notice error">
      <div class="notice-title">Có lỗi xảy ra</div>
      <div class="notice-text">${escapeHtml(message || "Không thể xử lý yêu cầu.")}</div>
    </div>
  `;
}

function showInfoCard(data, url) {
  const title = escapeHtml(data?.title || "Không có tiêu đề");
  const uploader = escapeHtml(data?.uploader || "Không rõ");
  const duration = formatDuration(data?.duration);
  const sourceUrl = escapeHtml(data?.webpage_url || url);
  const thumbnail = data?.thumbnail ? escapeHtml(data.thumbnail) : "";
  const platform = getPlatformName(url);

  resultEl.innerHTML = `
    <div class="card result-card">
      <div class="result-top">
        <div class="thumb">
          ${
            thumbnail
              ? `<img src="${thumbnail}" alt="${title}" loading="lazy" />`
              : `<div class="thumb-fallback">Không có ảnh xem trước</div>`
          }
        </div>

        <div class="result-main">
          <div class="badge-row">
            <span class="badge">${escapeHtml(platform)}</span>
            <span class="badge subtle">Preview</span>
          </div>

          <h3>${title}</h3>

          <div class="meta-grid">
            <div class="meta-item">
              <span class="meta-label">Kênh / Người đăng</span>
              <div class="meta-value">${uploader}</div>
            </div>

            <div class="meta-item">
              <span class="meta-label">Thời lượng</span>
              <div class="meta-value">${escapeHtml(duration)}</div>
            </div>
          </div>

          <a class="result-link" href="${sourceUrl}" target="_blank" rel="noopener noreferrer">
            Mở link gốc
          </a>
        </div>
      </div>
    </div>
  `;
}

function showDownloadSuccess(data, mode, originalUrl) {
  const fileName = escapeHtml(data?.fileName || "downloaded-file");
  const downloadUrl = escapeHtml(data?.downloadUrl || "#");
  const platform = escapeHtml(getPlatformName(originalUrl));
  const modeText = mode === "audio" ? "MP3" : "Video";

  resultEl.innerHTML = `
    <div class="notice success">
      <div class="notice-title">Tải thành công</div>
      <div class="notice-text">
        Nền tảng: <strong>${platform}</strong><br>
        Định dạng: <strong>${modeText}</strong><br>
        Tệp: <strong>${fileName}</strong>
      </div>
      <div class="notice-actions">
        <a href="${downloadUrl}" download="${fileName}">Tải xuống ngay</a>
      </div>
    </div>
  `;
}

async function callApi(endpoint, body) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Bạn chưa đăng nhập hoặc mật khẩu chưa đúng.");
    }
    throw new Error(data?.error || "Yêu cầu thất bại.");
  }

  return data;
}

async function handleInfo() {
  const url = normalizeUrl(urlEl.value);

  if (!url) {
    showError("Bạn chưa nhập link.");
    urlEl.focus();
    return;
  }

  if (!isValidHttpUrl(url)) {
    showError("Link chưa hợp lệ. Hãy dán đúng URL bắt đầu bằng http hoặc https.");
    urlEl.focus();
    return;
  }

  try {
    setButtonsBusy(true, infoBtn, "Đang lấy...");
    setLoading(true, "Đang lấy thông tin video...");
    showPlaceholder("Đang lấy thông tin video...");

    const data = await callApi("/api/info", { url });

    setVideoOptions(data.videoOptions || []);
    showInfoCard(data, url);
  } catch (error) {
    showError(error.message);
  } finally {
    setButtonsBusy(false);
    setLoading(false);
  }
}

async function handleDownload(mode) {
  const url = normalizeUrl(urlEl.value);

  if (!url) {
    showError("Bạn chưa nhập link.");
    urlEl.focus();
    return;
  }

  if (!isValidHttpUrl(url)) {
    showError("Link chưa hợp lệ. Hãy dán đúng URL bắt đầu bằng http hoặc https.");
    urlEl.focus();
    return;
  }

  const currentButton = mode === "audio" ? audioBtn : videoBtn;
  const loadingText = mode === "audio" ? "Đang tách mp3..." : "Đang tải video...";

  try {
    setButtonsBusy(true, currentButton, loadingText);
    setLoading(true, mode === "audio" ? "Đang xử lý mp3..." : "Đang xử lý video...");
    showPlaceholder(mode === "audio" ? "Đang tách file mp3..." : "Đang tải video về máy chủ...");

    const data = await callApi("/api/download", {
      url,
      mode,
      videoQuality: videoQualityEl.value,
      audioQuality: audioQualityEl.value
    });

    showDownloadSuccess(data, mode, url);

    const autoLink = document.createElement("a");
    autoLink.href = data.downloadUrl;
    autoLink.setAttribute("download", data.fileName || "");
    document.body.appendChild(autoLink);
    autoLink.click();
    autoLink.remove();
  } catch (error) {
    showError(error.message);
  } finally {
    setButtonsBusy(false);
    setLoading(false);
  }
}

infoBtn.addEventListener("click", handleInfo);
videoBtn.addEventListener("click", () => handleDownload("video"));
audioBtn.addEventListener("click", () => handleDownload("audio"));

urlEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleInfo();
  }
});

urlEl.addEventListener("paste", () => {
  setTimeout(() => {
    urlEl.value = normalizeUrl(urlEl.value);
  }, 0);
});

showInitState();
urlEl.focus();

pasteBtn.addEventListener("click", pasteFromClipboard);