import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLink, parseVlessLink, isSupportedLink } from "./parseLink.js";

test("parses a basic ws+tls link", () => {
  const p = parseVlessLink(
    "vless://uuid-1@example.com:443?type=ws&security=tls&path=%2Fchat&host=cdn.example.com&fp=chrome#My%20Server"
  );
  assert.equal(p.uuid, "uuid-1");
  assert.equal(p.host, "example.com");
  assert.equal(p.port, 443);
  assert.equal(p.type, "ws");
  assert.equal(p.security, "tls");
  assert.equal(p.path, "/chat");
  assert.equal(p.wsHost, "cdn.example.com");
  assert.equal(p.name, "My Server");
});

test("rejects non-vless links", () => {
  assert.throws(() => parseVlessLink("vmess://foo"), /Only vless:\/\/ links/);
});

test("rejects missing uuid or host", () => {
  assert.throws(() => parseVlessLink("vless://"), /missing uuid or host/);
});

test("rejects missing port", () => {
  assert.throws(() => parseVlessLink("vless://uuid@host"), /missing host or port/);
});

test("rejects reality without a public key", () => {
  assert.throws(
    () => parseVlessLink("vless://uuid@host:443?security=reality"),
    /security=reality requires a pbk/
  );
});

test("accepts reality with a public key", () => {
  const p = parseVlessLink("vless://uuid@host:443?security=reality&pbk=abc123&sid=de");
  assert.equal(p.security, "reality");
  assert.equal(p.publicKey, "abc123");
  assert.equal(p.shortId, "de");
});

test("rejects grpc without a service name", () => {
  assert.throws(() => parseVlessLink("vless://uuid@host:443?type=grpc"), /type=grpc requires a serviceName/);
});

test("defaults type to tcp and security to none", () => {
  const p = parseVlessLink("vless://uuid@host:443");
  assert.equal(p.type, "tcp");
  assert.equal(p.security, "none");
});

test("xhttp (and its old name splithttp) is recognised with its mode", () => {
  const a = parseVlessLink("vless://uuid@host:443?type=xhttp&security=tls&path=%2Fx&mode=packet-up");
  assert.equal(a.type, "xhttp");
  assert.equal(a.xhttpMode, "packet-up");
  assert.equal(a.path, "/x");
  assert.equal(parseVlessLink("vless://uuid@host:443?type=splithttp").type, "xhttp");
  assert.equal(parseVlessLink("vless://uuid@host:443?type=xhttp").xhttpMode, "auto");
});

test("parses hy2:// and hysteria2:// links via parseLink", () => {
  assert.equal(isSupportedLink("hy2://pw@swe.example.com:443/#Sweden"), true);
  assert.equal(isSupportedLink("hysteria2://pw@swe.example.com:443"), true);
  const p = parseLink("hy2://secret%21@swe.ibalamut.ru:443/?sni=swe.ibalamut.ru&obfs=salamander&obfs-password=opw&insecure=1#%F0%9F%87%B8%F0%9F%87%AA%20Sweden");
  assert.equal(p.protocol, "hysteria2");
  assert.equal(p.password, "secret!");
  assert.equal(p.host, "swe.ibalamut.ru");
  assert.equal(p.port, 443);
  assert.equal(p.sni, "swe.ibalamut.ru");
  assert.equal(p.obfs, "salamander");
  assert.equal(p.obfsPassword, "opw");
  assert.equal(p.allowInsecure, true);
  assert.equal(p.name, "🇸🇪 Sweden");
});

test("hy2 obfs-password with percent sign is not double-decoded", () => {
  const p = parseLink("hy2://pw@swe.example.com:443/?obfs=salamander&obfs-password=a%25b#S");
  assert.equal(p.obfsPassword, "a%b");
});

test("hy2 parses mport port-hopping ranges into sing-box server_ports", () => {
  const p = parseLink("hy2://pw@swe.example.com:443/?mport=20000-30000,40000#S");
  assert.deepEqual(p.serverPorts, ["20000:30000", "40000:40000"]);
});
