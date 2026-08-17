import type {
  SiteSpeedRequest,
  SiteSpeedResult,
  SpeedStatus,
} from "@/types/sitespeed";

export function analyzeSite(request: SiteSpeedRequest): SiteSpeedResult {
  // din analys

  let loadTimeMs;
  const rand = Math.random();

  const score = 100 - Math.round(rand * 100);

  if (request.device == "desktop") {
    // Räkna ut 800 + (en siffra mellan 0 och 1200)
    // Math.random() är mellan 0 och 0.99999
    loadTimeMs = 800 + Math.round(rand * 1200);
  } else {
    loadTimeMs = 1500 + Math.round(rand * 2000);
  }

  let status: SpeedStatus;

  if (loadTimeMs < 1500) {
    status = "good";
  } else if (loadTimeMs < 3000) {
    status = "warning";
  } else {
    status = "poor";
  }

  const result: SiteSpeedResult = {
    url: request.url,
    device: request.device,
    loadTimeMs,
    score,
    status,
  };

  return result;
}
