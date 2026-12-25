// Nyx core for the phone: the same link parser, subscription handling, config
// builder and helpers as the desktop app, with the few changes Android needs
// (the OS hands the tunnel to the core, there is no process/interface selection
// by name).
import { parseLink, parseVlessLink, isSupportedLink } from "../../src/parseLink.js";
import { buildSingBoxConfig, DNS_PROVIDERS } from "../../src/configBuilder.js";
import { buildXrayConfig, chooseCore } from "../../src/xrayConfig.js";
import qrcode from "qrcode-generator";

export { parseLink, parseVlessLink, isSupportedLink, DNS_PROVIDERS, buildXrayConfig, chooseCore };
export { findProtocolFallback, describeConnectionBadge } from "../../src/fallback.js";
export function makeQrSvg(text, cellSize = 6) {
  const qr = qrcode(0, "M");
  qr.addData(String(text || ""));
  qr.make();
  return qr.createSvgTag({ cellSize, margin: 2, scalable: true });
}
export { parseSubscription, decodeSubscriptionBody, planSubscriptionSync, linkKey, nameFromLink } from "../../src/subscription.js";
export { profileCountryCode, hostOf, emojiFlagCode, AVAILABLE_FLAGS } from "../../src/country.js";
export { GEO_URL, parseGeoCountry, profileCountryWithGeo, createGeoResolver } from "../../src/geoCountry.js";
export { buildGroups, parseProfileTitle, parseUserinfo, formatUsage } from "../../src/subscriptionGroups.js";
export { sortWithFavorites } from "../../src/selection.js";
export { explainSingBoxLine } from "../../src/errorHints.js";
export { parseIpInfo, leakVerdict, describeDns, IP_INFO_URL } from "../../src/leakCheck.js";
export { runSpeedtest } from "../../src/speedtest.js";

export function buildMobileConfig(link, opts = {}) {
  const profile = parseLink(link);
  const originalHost = profile.host;
  if (opts.serverIp) {
    // connect by address; the name stays as SNI / WebSocket Host
    profile.sni = profile.sni || originalHost;
    if (profile.type === "ws") profile.wsHost = profile.wsHost || originalHost;
    profile.host = opts.serverIp;
  }
  const choice = chooseCore(profile, "auto", { xrayAvailable: !!opts.xray });
  let xrayConfig = null;
  let upstream;
  if (choice.core === "xray" && opts.xray) {
    xrayConfig = buildXrayConfig(profile, {
      socksPort: opts.xray.port,
      socksAuth: opts.xray.auth,
      serverIp: opts.serverIp,
      fragment: opts.fragment,
    });
    const ipOrHost = opts.serverIp || (profile.host || "").replace(/^\[|\]$/g, "");
    const isIp = /^[\d.]+$/.test(ipOrHost) || ipOrHost.includes(":");
    upstream = {
      port: opts.xray.port,
      auth: opts.xray.auth,
      serverIps: isIp ? [ipOrHost] : [],
    };
  }
  const config = buildSingBoxConfig(profile, {
    dns: opts.dns,
    routing: opts.routing,
    fragment: upstream ? false : opts.fragment,
    rulesDir: opts.rulesDir,
    splitTunneling: undefined,
    upstream,
    // on Android the separate bootstrap resolver stalls (libbox has no local resolver)
    bootstrapDns: false,
    tunAddress: ["172.19.0.1/30", "fdfe:dcba:9876::1/126"],
  });
  const tun = config.inbounds.find((i) => i.type === "tun");
  delete tun.interface_name;
  delete tun.exclude_interface;
  delete tun.strict_route;
  tun.stack = "gvisor";
  tun.mtu = 1400;
  config.log = { level: "warn", timestamp: true };
  if (opts.clashPort && config.experimental?.clash_api) {
    config.experimental.clash_api.external_controller = `127.0.0.1:${opts.clashPort}`;
  }
  return { config, xrayConfig, profile, core: choice.core };
}
