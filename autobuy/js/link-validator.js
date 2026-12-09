
import {
  classifySocialUrl,
  normalizePlatformId,
  validatePlatformServiceLink,
  getServiceTargetTypes
} from "./platforms.js";

/**
 * Validate the original URL before requesting a preview.
 *
 * Normal URLs are checked immediately.
 * Shortened URLs are allowed to proceed to backend resolution,
 * but are NOT considered fully validated yet.
 */
export async function validateTarget({
  platformId,
  service = "",
  url
}) {
  const detected = classifySocialUrl(url);

  if (!detected.valid) {
    return detected;
  }

  const selectedPlatform = normalizePlatformId(platformId);

  if (
    selectedPlatform &&
    selectedPlatform !== detected.platformId
  ) {
    return {
      valid: false,
      reason: `This is a ${detected.platformName} link, but you selected another platform.`,
      platformId: detected.platformId,
      platformName: detected.platformName
    };
  }

  // Short links must be resolved by the backend before
  // their destination type can be confirmed.
  if (detected.needsResolution) {
    return {
      ...detected,
      valid: true,
      needsResolution: true,
      targetType: "unknown",
      message: "Resolving the destination link..."
    };
  }

  return validatePlatformServiceLink({
    platformId: selectedPlatform || detected.platformId,
    service,
    url
  });
}

/**
 * Validate the resolved backend preview.
 *
 * The backend should return at least one of:
 * - resolvedUrl
 * - finalUrl
 * - targetUrl
 * - targetType
 *
 * A shortened link is not accepted until its target type
 * can be identified.
 */
export function validateResolvedTarget({
  initialValidation,
  preview,
  platformId,
  service
}) {
  if (!initialValidation?.valid) {
    return {
      valid: false,
      reason: "The original link did not pass validation."
    };
  }

  if (preview?.valid === false) {
    return {
      valid: false,
      reason:
        preview.message ||
        preview.reason ||
        "The backend could not validate this target."
    };
  }

  const selectedPlatform = normalizePlatformId(
    platformId || initialValidation.platformId
  );

  const resolvedUrl =
    preview?.resolvedUrl ||
    preview?.finalUrl ||
    preview?.destinationUrl ||
    preview?.targetUrl ||
    preview?.url ||
    initialValidation.url;

  let detected;

  if (resolvedUrl) {
    detected = classifySocialUrl(resolvedUrl);
  }

  // Prefer classifying the resolved destination URL.
  // If the backend provides a target type but no final URL,
  // use that information as a fallback.
  if (!detected?.valid && preview?.targetType) {
    const backendPlatform = normalizePlatformId(
      preview.platformId ||
      preview.platformName ||
      initialValidation.platformId
    );

    detected = {
      valid: true,
      url: initialValidation.url,
      platformId: backendPlatform,
      platformName:
        preview.platformName ||
        initialValidation.platformName,
      targetType: String(preview.targetType).toLowerCase(),
      needsResolution: false
    };
  }

  if (!detected?.valid) {
    return {
      valid: false,
      reason: initialValidation.needsResolution
        ? "The shortened link could not be resolved. We cannot confirm whether it points to an account or video."
        : detected?.reason || "The destination URL could not be identified."
    };
  }

  if (detected.needsResolution || detected.targetType === "unknown") {
    return {
      valid: false,
      reason: "The destination was found, but its account, video or content type could not be identified."
    };
  }

  if (
    selectedPlatform &&
    detected.platformId !== selectedPlatform
  ) {
    return {
      valid: false,
      reason: `The resolved URL belongs to ${detected.platformName}, not the selected platform.`
    };
  }

  // Do not allow a shortened URL to resolve to another
  // platform, even if the original short domain was accepted.
  if (
    detected.platformId !== initialValidation.platformId
  ) {
    return {
      valid: false,
      reason: "The shortened link redirects to a different platform."
    };
  }

  const acceptedTypes = getServiceTargetTypes(service);

  if (
    acceptedTypes.length &&
    !acceptedTypes.includes(detected.targetType)
  ) {
    return {
      valid: false,
      reason: `This service requires a ${acceptedTypes.join(" or ")} link, but the destination is a ${detected.targetType} link.`
    };
  }

  return {
    ...initialValidation,
    ...detected,
    valid: true,
    needsResolution: false,
    originalUrl: initialValidation.url,
    resolvedUrl: detected.url || resolvedUrl,
    targetUrl: detected.url || resolvedUrl
  };
}
