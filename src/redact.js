// A vless:// UUID or hy2:// password is the actual credential for that server.
// Writing it in full to the diagnostics log means anyone who reads that log
// (a support thread, a seized/inspected machine, a screenshot) gets a working
// copy of the user's server access — so log output shows only enough of it
// to recognize which profile it was, never enough to reuse.
export function redactVlessLink(link) {
  if (typeof link !== "string") return link;
  let result = link.replace(/^((?:vless|hy2|hysteria2):\/\/)([^@]+)(@)/i, (_match, scheme, cred, at) => {
    const visible = cred.slice(0, 4);
    return `${scheme}${visible}…redacted${at}`;
  });
  result = result.replace(/([?&]obfs-password=)([^&#]*)/i, "$1…redacted");
  return result;
}
