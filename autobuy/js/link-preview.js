import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { validateTarget } from "./link-validator.js";

let timer = null;
let activeController = null;
let requestSequence = 0;

export function bindLinkPreview({
  platformInput,
  serviceInput,
  urlInput,
  previewRoot,
  statusRoot,
  confirmInput,
  onValidated
} = {}) {
  if (!urlInput || !previewRoot) return () => {};

  const update = () => {
    clearTimeout(timer);
    activeController?.abort();
    activeController = null;
    requestSequence += 1;
    const sequence = requestSequence;

    if (confirmInput) confirmInput.checked = false;

    timer = setTimeout(async () => {
      const url = urlInput.value.trim();

      if (!url) {
        previewRoot.replaceChildren();
        setStatus(statusRoot, "Paste a target link to check it.");
        onValidated?.(null);
        return;
      }

      if (!platformInput?.value) {
        setStatus(statusRoot, "Select a platform before checking this link.", "invalid");
        onValidated?.(null);
        return;
      }
      if (!serviceInput?.value) {
        setStatus(statusRoot, "Select a service before checking this link.", "invalid");
        onValidated?.(null);
        return;
      }

      const validation = await validateTarget({
        platformId: platformInput.value,
        url
      });

      if (sequence !== requestSequence) return;

      if (!validation.valid) {
        renderPreview(previewRoot, {
          valid: false,
          message: validation.reason,
          url
        });
        setStatus(statusRoot, validation.reason, "invalid");
        onValidated?.(null);
        return;
      }

      const controller = new AbortController();
      activeController = controller;

      try {
        const response = await api.post(
          CONFIG.endpoints.preview,
          {
            platformId: validation.platformId,
            targetUrl: validation.url
          },
          { signal: controller.signal }
        );

        if (sequence !== requestSequence) return;

        const preview = response?.preview || response;
        const result = {
          ...validation,
          ...(preview || {}),
          valid: preview?.valid !== false,
          url: validation.url,
          targetUrl: validation.url
        };

        if (!result.valid) {
          const message = result.message || "The backend could not validate this target.";
          renderPreview(previewRoot, { valid: false, message, url });
          setStatus(statusRoot, message, "invalid");
          onValidated?.(null);
          return;
        }

        renderPreview(previewRoot, result);
        setStatus(
          statusRoot,
          "Link recognized. Review the target before confirming.",
          "valid"
        );
        onValidated?.(result);
      } catch (error) {
        if (error.name === "AbortError" || error.name === "RequestTimeoutError" && controller.signal.aborted) return;
        if (sequence !== requestSequence) return;

        renderPreview(previewRoot, {
          valid: false,
          message: error.message,
          url
        });
        setStatus(statusRoot, error.message, "invalid");
        onValidated?.(null);
      } finally {
        if (activeController === controller) activeController = null;
      }
    }, CONFIG.previewDebounceMs);
  };

  [platformInput, serviceInput, urlInput]
    .filter(Boolean)
    .forEach(element => element.addEventListener("change", update));

  urlInput.addEventListener("input", update);

  return () => {
    clearTimeout(timer);
    activeController?.abort();
    [platformInput, serviceInput, urlInput]
      .filter(Boolean)
      .forEach(element => {
        element.removeEventListener("change", update);
        element.removeEventListener("input", update);
      });
  };
}

function setStatus(root, message, state = "") {
  if (!root) return;
  root.textContent = message;
  root.className = `ab-link-state ${state}`;
}

function renderPreview(root, data) {
  root.replaceChildren();

  if (!data.valid) {
    const box = document.createElement("div");
    box.className = "ab-message error";
    box.textContent = data.message || "Unable to validate this link.";
    root.append(box);
    return;
  }

  const card = document.createElement("div");
  card.className = "ab-preview";

  const media = document.createElement("div");
  media.className = "ab-preview-media";

  const thumbnail = data.thumbnailUrl || data.image;
  if (thumbnail) {
    const image = document.createElement("img");
    image.src = thumbnail;
    image.alt = "Target preview";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => {
      media.replaceChildren();
      media.textContent = "Preview unavailable";
    };
    media.append(image);
  } else {
    media.textContent = data.targetType === "profile" ? "Profile" : "Content";
  }

  const body = document.createElement("div");
  const title = document.createElement("div");
  title.className = "ab-preview-title";
  title.textContent =
    data.title ||
    data.username ||
    data.displayName ||
    `${data.platformName || data.platformId} ${data.targetType || "target"}`;

  const meta = document.createElement("div");
  meta.className = "ab-preview-meta";

  [
    data.platformName || data.platformId,
    data.targetType,
    data.username ? `@${String(data.username).replace(/^@/, "")}` : ""
  ].filter(Boolean).forEach(value => {
    const span = document.createElement("span");
    span.textContent = value;
    meta.append(span);
  });

  const link = document.createElement("div");
  link.className = "ab-preview-link";
  link.textContent = data.url || data.targetUrl || "";

  body.append(title, meta, link);
  card.append(media, body);

  const note = document.createElement("p");
  note.className = "ab-preview-note";
  note.textContent = data.previewAvailable === false
    ? "The link passed backend validation. Rich preview details are not available for this platform."
    : "Check that this is the exact account or content you want to promote.";

  root.append(card, note);
}
