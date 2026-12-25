import { parseLink } from "./parseLink.js";

// Finds a sibling profile on the same server host using a different protocol
// (e.g. falls back from Hysteria2/UDP to VLESS/XHTTP/TCP, or vice versa).
export function findProtocolFallback(profiles, currentProfile) {
  if (!currentProfile || !Array.isArray(profiles) || profiles.length < 2) return null;
  let current;
  try {
    current = parseLink(currentProfile.link);
  } catch {
    return null;
  }
  const host = String(current.host || "").toLowerCase();
  if (!host) return null;

  const isHy2 = current.protocol === "hysteria2";
  for (const candidate of profiles) {
    if (!candidate || candidate.id === currentProfile.id) continue;
    let parsed;
    try {
      parsed = parseLink(candidate.link);
    } catch {
      continue;
    }
    if (String(parsed.host || "").toLowerCase() !== host) continue;
    const candIsHy2 = parsed.protocol === "hysteria2";
    if (candIsHy2 !== isHy2) return candidate;
  }
  return null;
}

// Human-friendly badge label for the active core/protocol in the UI.
export function describeConnectionBadge(profile, core) {
  if (!profile) return null;
  if (profile.protocol === "hysteria2") return "sing-box · HY2 (QUIC)";
  const transport = (profile.type || "tcp").toUpperCase();
  const labelCore = core === "xray" ? "Xray" : "sing-box";
  return `${labelCore} · ${transport}`;
}
