// Small user-agent reader: device type, OS + version, browser + version. No library, no fingerprinting.
export type Device = {
  device: "mobile" | "tablet" | "desktop";
  os: string;
  osVersion: string | null;
  browser: string;
  browserVersion: string | null;
};

const ver = (v: string | undefined) =>
  v ? v.replace(/_/g, ".").slice(0, 20) : null;

/** hints: optional values the browser gave (Client Hints platformVersion, touch points). */
export function parseUA(
  ua: string,
  hints?: { platformVersion?: string; touch?: number; model?: string },
): Device {
  ua = ua.slice(0, 500);
  let os = "Other";
  let osVersion: string | null = null;
  let m: RegExpMatchArray | null;
  if ((m = ua.match(/(?:iPhone|iPod).*? OS (\d+[_.\d]*)/)))
    [os, osVersion] = ["iOS", ver(m[1])];
  else if ((m = ua.match(/iPad.*? OS (\d+[_.\d]*)/)))
    [os, osVersion] = ["iPadOS", ver(m[1])];
  else if ((m = ua.match(/Android (\d+(?:\.\d+)*)/)))
    [os, osVersion] = ["Android", ver(m[1])];
  else if ((m = ua.match(/Windows NT (\d+\.\d+)/))) {
    os = "Windows";
    osVersion =
      m[1] === "10.0"
        ? hints?.platformVersion && parseInt(hints.platformVersion) >= 13
          ? "11"
          : "10"
        : m[1];
  } else if ((m = ua.match(/Mac OS X (\d+[_.\d]*)/))) {
    // iPadOS asks for desktop sites with a Mac user agent; touch points tell them apart
    if ((hints?.touch ?? 0) > 1) [os, osVersion] = ["iPadOS", null];
    else
      [os, osVersion] = [
        "macOS",
        hints?.platformVersion ? ver(hints.platformVersion) : ver(m[1]),
      ];
  } else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";
  if (os === "Android" && hints?.platformVersion)
    osVersion = ver(hints.platformVersion);

  let browser = "Other";
  let browserVersion: string | null = null;
  const b: [RegExp, string][] = [
    [/EdgA?\/(\d+[.\d]*)/, "Edge"],
    [/SamsungBrowser\/(\d+[.\d]*)/, "Samsung Internet"],
    [/OPR\/(\d+[.\d]*)/, "Opera"],
    [/CriOS\/(\d+[.\d]*)/, "Chrome"],
    [/FxiOS\/(\d+[.\d]*)/, "Firefox"],
    [/Firefox\/(\d+[.\d]*)/, "Firefox"],
    [/Chrome\/(\d+[.\d]*)/, "Chrome"],
    [/Version\/(\d+[.\d]*).*Safari/, "Safari"],
  ];
  for (const [re, name] of b) {
    if ((m = ua.match(re))) {
      browser = name;
      browserVersion = m[1].split(".").slice(0, 2).join(".");
      break;
    }
  }
  if (browser === "Other" && /(iPhone|iPad).*AppleWebKit/.test(ua))
    browser = "In-app (iOS)";
  if (/FBAN|FBAV|Instagram|Snapchat|TikTok|LinkedInApp/.test(ua))
    browser = `${browser} (in-app)`;

  let device: Device["device"] = "desktop";
  if (
    os === "iPadOS" ||
    /Tablet/.test(ua) ||
    (os === "Android" && !/Mobile/.test(ua))
  )
    device = "tablet";
  else if (/Mobi|iPhone|iPod/.test(ua)) device = "mobile";
  return { device, os, osVersion, browser, browserVersion };
}
