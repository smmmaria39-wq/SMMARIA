
import { api } from "./api.js";
import { CONFIG } from "./config.js";

import {
  validateTarget,
  validateResolvedTarget
} from "./link-validator.js";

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
  if (!urlInput || !previewRoot) {
    return () => {};
  }

  const update = () => {
    clearTimeout(timer);

    activeController?.abort();
    activeController = null;

    requestSequence += 1;
    const sequence = requestSequence;

    if (confirmInput) {
      confirmInput.checked = false;
    }

    timer = setTimeout(async () => {
      const url = urlInput.value.trim();

      if (!url) {
        previewRoot.replaceChildren();

        setStatus(
          statusRoot,
          "Paste a target link to check it."
        );

        onValidated?.(null);
        return;
      }

      const serviceOption =
        serviceInput?.selectedOptions?.[0];

      const serviceType =
        serviceOption?.dataset.type ||
        serviceOption?.dataset.serviceType ||
        serviceOption?.value ||
        "";

      const serviceName =
        serviceOption?.textContent?.trim() || "";

      const service = {
        type: serviceType,
        name: serviceName
      };

      setStatus(
        statusRoot,
        "Checking platform and destination..."
      );

      try {
        // ------------------------------------------
        // STEP 1: LOCAL PLATFORM VALIDATION
        // ------------------------------------------

        const validation = await validateTarget({
          platformId: platformInput?.value,
          service,
          url
        });

        if (sequence !== requestSequence) return;

        if (!validation.valid) {
          showError(
            previewRoot,
            statusRoot,
            validation.reason,
            url
          );

          onValidated?.(null);
          return;
        }

        // ------------------------------------------
        // STEP 2: BACKEND DESTINATION RESOLUTION
        // ------------------------------------------

        const controller = new AbortController();
        activeController = controller;

        setStatus(
          statusRoot,
          validation.needsResolution
            ? "Resolving shortened link and identifying destination..."
            : "Checking destination and loading preview..."
        );

        const response = await api.post(
          CONFIG.endpoints.preview,
          {
            platformId: validation.platformId,
            targetUrl: validation.url,
            serviceType,
            serviceName
          },
          {
            signal: controller.signal
          }
        );

        if (sequence !== requestSequence) return;

        const preview =
          response?.preview ||
          response?.data?.preview ||
          response?.data ||
          response;

        // ------------------------------------------
        // STEP 3: VERIFY THE RESOLVED DESTINATION
        // ------------------------------------------

        const resolved = validateResolvedTarget({
          initialValidation: validation,
          preview,
          platformId: platformInput?.value,
          service
        });

        if (!resolved.valid) {
          showError(
            previewRoot,
            statusRoot,
            resolved.reason,
            url
          );

          onValidated?.(null);
          return;
        }

        // ------------------------------------------
        // STEP 4: BUILD THE FINAL PREVIEW
        // ------------------------------------------

        const result = {
          ...validation,
          ...preview,
          ...resolved,

          valid: true,

          originalUrl: validation.url,

          url:
            resolved.resolvedUrl ||
            validation.url,

          targetUrl:
            resolved.resolvedUrl ||
            validation.url,

          platformId: resolved.platformId,
          platformName: resolved.platformName,
          targetType: resolved.targetType
        };

        renderPreview(previewRoot, result);

        setStatus(
          statusRoot,
          `${result.platformName} ${result.targetType} link recognized. Review before confirming.`,
          "valid"
        );

        onValidated?.(result);

      } catch (error) {
        if (
          error.name === "AbortError" ||
          (
            error.name === "RequestTimeoutError" &&
            activeController?.signal.aborted
          )
        ) {
          return;
        }

        if (sequence !== requestSequence) return;

        showError(
          previewRoot,
          statusRoot,
          error.message ||
            "Unable to verify this destination. Please try again.",
          url
        );

        onValidated?.(null);

      } finally {
        activeController = null;
      }
    }, CONFIG.previewDebounceMs);
  };

  // Revalidate when any relevant selection changes.
  [platformInput, serviceInput].filter(Boolean).forEach(element => {
    element.addEventListener("change", update);
  });

  urlInput.addEventListener("input", update);
  urlInput.addEventListener("change", update);

  return () => {
    clearTimeout(timer);

    activeController?.abort();
    activeController = null;

    [platformInput, serviceInput].filter(Boolean).forEach(element => {
      element.removeEventListener("change", update);
    });

    urlInput.removeEventListener("input", update);
    urlInput.removeEventListener("change", update);
  };
}

// ======================================================
// STATUS
// ======================================================

function setStatus(root, message, state = "") {
  if (!root) return;

  root.textContent = message;
  root.className = `ab-link-state ${state}`;
}

// ======================================================
// ERROR DISPLAY
// ======================================================

function showError(root, statusRoot, message, url) {
  renderPreview(root, {
    valid: false,
    message,
    url
  });

  setStatus(
    statusRoot,
    message,
    "invalid"
  );
}

// ======================================================
// PREVIEW RENDERING
// ======================================================

function renderPreview(root, data) {
  root.replaceChildren();

  if (!data.valid) {
    const box = document.createElement("div");

    box.className = "ab-message error";
    box.textContent =
      data.message || "Unable to validate this link.";

    root.append(box);
    return;
  }

  const card = document.createElement("div");
  card.className = "ab-preview";

  // Preview media
  const media = document.createElement("div");
  media.className = "ab-preview-media";

  const thumbnail =
    data.thumbnailUrl ||
    data.image ||
    data.imageUrl;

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
    media.textContent =
      data.targetType === "profile"
        ? "Profile"
        : data.targetType === "video"
          ? "Video"
          : "Content";
  }

  // Preview body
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
    data.username
      ? `@${String(data.username).replace(/^@/, "")}`
      : ""
  ].filter(Boolean).forEach(value => {
    const span = document.createElement("span");
    span.textContent = value;
    meta.append(span);
  });

  const link = document.createElement("div");
  link.className = "ab-preview-link";

  link.textContent =
    data.resolvedUrl ||
    data.targetUrl ||
    data.url ||
    "";

  body.append(title, meta, link);
  card.append(media, body);

  const note = document.createElement("p");
  note.className = "ab-preview-note";

  note.textContent =
    data.previewAvailable === false
      ? "The destination was validated, but rich preview details are unavailable."
      : "Check that this is the exact account or content you want to promote.";

  root.append(card, note);
}
