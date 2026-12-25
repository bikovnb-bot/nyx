import { test } from "node:test";
import assert from "node:assert/strict";
import { findProtocolFallback, describeConnectionBadge } from "./fallback.js";
import { parseLink } from "./parseLink.js";

const profiles = [
  { id: "uk-xhttp", name: "UK", link: "vless://11111111-1111-1111-1111-111111111111@sub.ibalamut.ru:443?type=xhttp&security=tls&path=%2Fxhttp#UK" },
  { id: "uk-hy2", name: "UK (HY2)", link: "hy2://pw@sub.ibalamut.ru:443/?sni=sub.ibalamut.ru#UK" },
  { id: "se-hy2", name: "SE (HY2)", link: "hy2://pw@swe.ibalamut.ru:443/?sni=swe.ibalamut.ru#SE" },
];

test("finds opposite-protocol fallback on the same host", () => {
  assert.equal(findProtocolFallback(profiles, profiles[0]).id, "uk-hy2");
  assert.equal(findProtocolFallback(profiles, profiles[1]).id, "uk-xhttp");
  assert.equal(findProtocolFallback(profiles, profiles[2]), null);
});

test("describes active core and protocol badge cleanly", () => {
  assert.equal(describeConnectionBadge(parseLink(profiles[0].link), "xray"), "Xray · XHTTP");
  assert.equal(describeConnectionBadge(parseLink(profiles[1].link), "singbox"), "sing-box · HY2 (QUIC)");
  assert.equal(describeConnectionBadge(null, "singbox"), null);
});
