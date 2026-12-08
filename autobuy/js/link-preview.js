import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { validateTarget } from "./link-validator.js";

let timer = null;
let activeController = null;

export function bindLinkPreview({ platformInput, serviceInput, urlInput, previewRoot, statusRoot, confirmInput, onValidated } = {}) {
  if (!urlInput || !previewRoot) return () => {};
  const update = () => {
    clearTimeout(timer);
    if (activeController) activeController.abort();
    if (confirmInput) confirmInput.checked = false;
    timer = setTimeout(async () => {
      const url = urlInput.value.trim();
      if (!url) { previewRoot.replaceChildren(); setStatus(statusRoot, "Paste a target link to check it."); onValidated?.(null); return; }
      try {
        const validation = await validateTarget({
          platformId: platformInput?.value,
          service: serviceInput?.selectedOptions?.[0]?.dataset.category || serviceInput?.value,
          url
        });
        if (!validation.valid) {
          renderPreview(previewRoot, { valid: false, message: validation.reason, url });
          setStatus(statusRoot, validation.reason, "invalid"); onValidated?.(validation); return;
        }
        const preview = await api.post(CONFIG.endpoints.previewLink, { url: validation.url, platformId: validation.platformId, targetType: validation.targetType });
        renderPreview(previewRoot, { ...validation, ...(preview || {}), url: validation.url });
        setStatus(statusRoot, "Link recognized. Review the target before confirming.", "valid");
        onValidated?.({ ...validation, preview: preview || null });
      } catch (error) {
        renderPreview(previewRoot, { valid: false, message: error.message, url });
        setStatus(statusRoot, error.message, "invalid"); onValidated?.(null);
      }
    }, CONFIG.previewDebounceMs);
  };
  [platformInput, serviceInput, urlInput].filter(Boolean).forEach(el => el.addEventListener("change", update));
  urlInput.addEventListener("input", update);
  return () => { clearTimeout(timer); if (activeController) activeController.abort(); [platformInput, serviceInput, urlInput].filter(Boolean).forEach(el => { el.removeEventListener("change", update); el.removeEventListener("input", update); }); };
}

function setStatus(root, message, state = "") {
  if (!root) return;
  root.textContent = message; root.className = `ab-link-state ${state}`;
}
function renderPreview(root, data) {
  root.replaceChildren();
  if (!data.valid) {
    const box = document.createElement("div"); box.className = "ab-message error"; box.textContent = data.message || "Unable to validate this link."; root.append(box); return;
  }
  const card = document.createElement("div"); card.className = "ab-preview";
  const media = document.createElement("div"); media.className = "ab-preview-media";
  if (data.thumbnailUrl || data.image) {
    const img = document.createElement("img"); img.src = data.thumbnailUrl || data.image; img.alt = "Target preview"; img.referrerPolicy = "no-referrer";
    img.onerror = () => { media.textContent = "Preview unavailable"; }; media.append(img);
  } else media.textContent = data.targetType === "profile" ? "Profile" : "Content";
  const body = document.createElement("div");
  const title = document.createElement("div"); title.className = "ab-preview-title"; title.textContent = data.title || data.username || data.displayName || `${data.platformName} ${data.targetType}`;
  const meta = document.createElement("div"); meta.className = "ab-preview-meta";
  [data.platformName, data.targetType, data.username ? `@${String(data.username).replace(/^@/,"")}` : ""].filter(Boolean).forEach(value => { const span = document.createElement("span"); span.textContent = value; meta.append(span); });
  const link = document.createElement("div"); link.className = "ab-preview-link"; link.textContent = data.url;
  body.append(title, meta, link);
  card.append(media, body);
  const note = document.createElement("p"); note.className = "ab-preview-note"; note.textContent = data.previewAvailable === false ? "The platform did not provide public preview details. Confirm the target URL carefully." : "Check that this is the exact account or content you want to promote.";
  root.append(card, note);
}
