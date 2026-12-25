export function isSupportedLink(link) {
  return /^(vless|hy2|hysteria2):\/\//i.test(String(link || "").trim());
}

export function parseLink(link) {
  const s = String(link || "").trim();
  if (/^(hy2|hysteria2):\/\//i.test(s)) return parseHysteria2Link(s);
  return parseVlessLink(s);
}

export function parseHysteria2Link(link) {
  const m = /^(hy2|hysteria2):\/\//i.exec(link);
  if (!m) {
    throw new Error("Only hy2:// or hysteria2:// links are supported");
  }
  const withoutScheme = link.slice(m[0].length);
  const [authAndHost, fragment = ""] = splitOnce(withoutScheme, "#");
  const [auth, hostPart] = splitOnce(authAndHost, "@");
  if (!auth || !hostPart) {
    throw new Error("Malformed hy2 link: missing password or host");
  }

  const [hostAndPortRaw, query = ""] = splitOnce(hostPart, "?");
  const hostAndPort = hostAndPortRaw.replace(/\/+$/, "");
  const [host, portStr] = hostAndPort.includes(":") && !hostAndPort.endsWith("]")
    ? splitLastColon(hostAndPort)
    : [hostAndPort, "443"];
  const port = Number(portStr);
  if (!host || !Number.isFinite(port) || port <= 0) {
    throw new Error("Malformed hy2 link: invalid host or port");
  }

  const params = new URLSearchParams(query);
  const sni = params.get("sni") || "";
  const obfs = params.get("obfs") || "";
  const obfsPassword = params.get("obfs-password") || "";
  const mportRaw = params.get("mport") || "";
  // sing-box expects server_ports entries like "20000:50000" (colon, not dash)
  const serverPorts = mportRaw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const range = /^(\d+)-(\d+)$/.exec(part);
      if (range) return `${range[1]}:${range[2]}`;
      if (/^\d+$/.test(part)) return `${part}:${part}`;
      return null;
    })
    .filter(Boolean);
  if (obfs && obfs !== "salamander") {
    throw new Error(`Unsupported hy2 obfs: ${obfs}`);
  }

  return {
    protocol: "hysteria2",
    password: decodeURIComponent(auth),
    host,
    port,
    serverPorts: serverPorts.length ? serverPorts : undefined,
    name: decodeURIComponent(fragment) || host,
    type: "hysteria2",
    security: "tls",
    sni,
    fingerprint: "",
    allowInsecure: params.get("insecure") === "1" || params.get("allowInsecure") === "1",
    obfs,
    obfsPassword,
    upMbps: Number(params.get("upmbps")) || 0,
    downMbps: Number(params.get("downmbps")) || 0,
  };
}

export function parseVlessLink(link) {
  if (!link.startsWith("vless://")) {
    throw new Error("Only vless:// links are supported");
  }

  const withoutScheme = link.slice("vless://".length);
  const [authAndHost, fragment = ""] = withoutScheme.split("#");
  const [uuid, hostPart] = splitOnce(authAndHost, "@");
  if (!uuid || !hostPart) {
    throw new Error("Malformed vless link: missing uuid or host");
  }

  const [hostAndPort, query = ""] = splitOnce(hostPart, "?");
  const [host, portStr] = splitLastColon(hostAndPort);
  const port = Number(portStr);
  if (!host || !portStr || !Number.isFinite(port)) {
    throw new Error("Malformed vless link: missing host or port");
  }

  const params = new URLSearchParams(query);
  const security = params.get("security") || "none";
  // "splithttp" is the old name of XHTTP; both mean the same transport.
  const rawType = params.get("type") || "tcp";
  const type = rawType === "splithttp" ? "xhttp" : rawType;
  const publicKey = params.get("pbk") || "";
  const serviceName = params.get("serviceName") ? decodeURIComponent(params.get("serviceName")) : "";

  if (security === "reality" && !publicKey) {
    throw new Error("Malformed vless link: security=reality requires a pbk (public key) parameter");
  }
  if (type === "grpc" && !serviceName) {
    throw new Error("Malformed vless link: type=grpc requires a serviceName parameter");
  }

  return {
    protocol: "vless",
    uuid,
    host,
    port,
    name: decodeURIComponent(fragment) || host,
    type,
    security,
    path: params.get("path") ? decodeURIComponent(params.get("path")) : "/",
    wsHost: params.get("host") || "",
    sni: params.get("sni") || "",
    fingerprint: params.get("fp") || "chrome",
    allowInsecure: params.get("allowInsecure") === "1",
    flow: params.get("flow") || "",
    // reality
    publicKey,
    shortId: params.get("sid") || "",
    spiderX: params.get("spx") ? decodeURIComponent(params.get("spx")) : "",
    // grpc
    serviceName,
    // xhttp (only the Xray core carries it)
    xhttpMode: params.get("mode") || "auto",
  };
}

function splitOnce(str, sep) {
  const idx = str.indexOf(sep);
  if (idx === -1) return [str, ""];
  return [str.slice(0, idx), str.slice(idx + sep.length)];
}

function splitLastColon(str) {
  const idx = str.lastIndexOf(":");
  if (idx === -1) return [str, ""];
  return [str.slice(0, idx), str.slice(idx + 1)];
}
