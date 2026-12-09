
import { api } from "./api.js";
import { CONFIG } from "./config.js";

import {
  validateTarget,
  validateResolvedTarget
} from "./link-validator.js";

// ======================================================
// STATE
// ======================================================

let timer = null;
let activeController = null;
let requestSequence = 0;

// ======================================================
// BIND LINK PREVIEW
// ======================================================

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

  // --------------------------------------------------
  // UPDATE AND REVALIDATE
  // --------------------------------------------------

  const update = () => {
    clearTimeout(timer);

    // Cancel any previous request.
    activeController?.abort();
    activeController = null;

    // Invalidate all previous validation results.
    requestSequence += 1;

    const sequence = requestSequence;

    if (confirmInput) {
      confirmInput.checked = false;
    }

    // Immediately clear the saved campaign validation.
    onValidated?.(null);

    timer = setTimeout(async () => {
      const url = urlInput.value.trim();

      if (!url) {
        previewRoot.replaceChildren();

        setStatus(
          statusRoot,
          "Paste a target link to check it."
        );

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

        // ==========================================
        // STEP 1: LOCAL PLATFORM VALIDATION
        // ==========================================

        const validation = await validateTarget({
          platformId: platformInput?.value,
          service,
          url
        });

        if (sequence !== requestSequence) {
          return;
        }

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

        // ==========================================
        // STEP 2: BACKEND DESTINATION RESOLUTION
        // ==========================================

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

        if (sequence !== requestSequence) {
          return;
        }

        const preview =
          response?.preview ||
          response?.data?.preview ||
          response?.data ||
          response;

        // ==========================================
        // STEP 3: VERIFY RESOLVED DESTINATION
        // ==========================================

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

        // ==========================================
        // STEP 4: BUILD FINAL VALIDATION RESULT
        // ==========================================

        const resolvedUrl =
          resolved.resolvedUrl ||
          preview.resolvedUrl ||
          validation.url;

        const result = {
          ...validation,
          ...preview,
          ...resolved,

          valid: true,

          // Preserve the URL originally entered.
          originalUrl: validation.url,

          // Store the resolved destination separately.
          resolvedUrl,

          url: resolvedUrl,
          targetUrl: resolvedUrl,

          platformId: resolved.platformId,
          platformName: resolved.platformName,
          targetType: resolved.targetType
        };

        // ==========================================
        // STEP 5: RENDER SUCCESSFUL PREVIEW
        // ==========================================

        renderPreview(previewRoot, result);

        setStatus(
          statusRoot,
          `${result.platformName} ${result.targetType} link recognized. Review before confirming.`,
          "valid"
        );

        // ==========================================
        // STEP 6: SAVE VALIDATION FOR CAMPAIGN
        // ==========================================

        // IMPORTANT:
        // Pass the original entered URL as argument 2.
        // Do not pass the resolved URL here.
        //
        // campaign.js compares this URL with the
        // original target URL in the campaign form.

        onValidated?.(result, url);

      } catch (error) {

        // Ignore requests that were cancelled or replaced.
        if (
          error.name === "AbortError" ||
          (
            error.name === "RequestTimeoutError" &&
            activeController?.signal.aborted
          )
        ) {
          return;
        }

        if (sequence !== requestSequence) {
          return;
        }

        showError(
          previewRoot,
          statusRoot,
          error.message ||
            "Unable to verify this destination. Please try again.",
          url
        );

        onValidated?.(null);

      } finally {

        // Only clear the controller belonging to this request.
        if (sequence === requestSequence) {
          activeController = null;
        }
      }

    }, CONFIG.previewDebounceMs);
  };

  // ==================================================
  // EVENT LISTENERS
  // ==================================================

  // Revalidate whenever platform or service changes.
  [platformInput, serviceInput]
    .filter(Boolean)
    .forEach(element => {
      element.addEventListener("change", update);
    });

  // Revalidate whenever the target URL changes.
  urlInput.addEventListener("input", update);
  urlInput.addEventListener("change", update);

  // ==================================================
  // INITIAL VALIDATION
  // ==================================================

  update();

  // ==================================================
  // CLEANUP
  // ==================================================

  return () => {
    clearTimeout(timer);

    requestSequence += 1;

    activeController?.abort();
    activeController = null;

    // Clear saved validation when this binding is removed.
    onValidated?.(null);

    [platformInput, serviceInput]
      .filter(Boolean)
      .forEach(element => {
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

  // --------------------------------------------------
  // PREVIEW MEDIA
  // --------------------------------------------------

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
          : data.targetType === "post"
            ? "Post"
            : "Content";
  }

  // --------------------------------------------------
  // PREVIEW BODY
  // --------------------------------------------------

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
  ]
    .filter(Boolean)
    .forEach(value => {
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

  // --------------------------------------------------
  // PREVIEW NOTE
  // --------------------------------------------------

  const note = document.createElement("p");

  note.className = "ab-preview-note";

  note.textContent =
    data.previewAvailable === false
      ? "The destination was validated, but rich preview details are unavailable."
      : "Check that this is the exact account or content you want to promote.";

  root.append(card, note);
}
