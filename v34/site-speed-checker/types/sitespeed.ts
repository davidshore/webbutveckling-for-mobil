export type DeviceType = "mobile" | "desktop";
export type SpeedStatus = "good" | "warning" | "poor";

export type SiteSpeedRequest2 = {
  url: string;
  device: DeviceType;
};

export interface SiteSpeedRequest {
  url: string;
  device: DeviceType;
}

export interface SiteSpeedResult {
  url: string;
  device: DeviceType;
  loadTimeMs: number;
  score: number;
  status: SpeedStatus;
}

const testRequest: SiteSpeedRequest = {
  url: "example.com",
  device: "mobile",
};
