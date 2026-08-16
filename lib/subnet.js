// Pure IPv4 subnet math. All values handled as unsigned 32-bit ints.

export function ipToInt(ip) {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = (n * 256 + v) >>> 0;
  }
  return n >>> 0;
}

export function intToIp(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

export function maskFromPrefix(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

export function parseCidr(input) {
  const m = input.trim().match(/^([\d.]+)\s*\/\s*(\d{1,2})$/);
  if (!m) return { error: "ERR_FORMAT" };
  const ip = ipToInt(m[1]);
  const prefix = Number(m[2]);
  if (ip === null) return { error: "ERR_IP" };
  if (prefix < 0 || prefix > 32) return { error: "ERR_PREFIX" };
  return { ip, prefix };
}

export function ipClass(ip) {
  const o = ip >>> 24;
  if (o < 128) return "A";
  if (o < 192) return "B";
  if (o < 224) return "C";
  if (o < 240) return "D (multicast)";
  return "E (reserved)";
}

export function isPrivate(ip) {
  const a = ip >>> 24;
  const b = (ip >>> 16) & 255;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a === 127 ||
    (a === 169 && b === 254)
  );
}

export function computeSubnet(ip, prefix) {
  const mask = maskFromPrefix(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? total : Math.max(total - 2, 0);
  return {
    input: intToIp(ip),
    prefix,
    mask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    firstHost: intToIp(prefix >= 31 ? network : (network + 1) >>> 0),
    lastHost: intToIp(prefix >= 31 ? broadcast : (broadcast - 1) >>> 0),
    totalAddresses: total,
    usableHosts: usable,
    ipClass: ipClass(ip),
    scopePrivate: isPrivate(ip),
    networkInt: network,
    broadcastInt: broadcast,
  };
}

// Smallest prefix that fits `hosts` usable addresses (+network +broadcast).
export function prefixForHosts(hosts) {
  if (hosts <= 0) return null;
  const needed = hosts + 2;
  const bits = Math.ceil(Math.log2(needed));
  const prefix = 32 - bits;
  return prefix < 0 ? null : Math.min(prefix, 30);
}

// VLSM: allocate sequentially inside a base block, largest demand first.
export function planVlsm(baseIp, basePrefix, demands) {
  const baseMask = maskFromPrefix(basePrefix);
  const baseNetwork = (baseIp & baseMask) >>> 0;
  const baseEnd = (baseNetwork + 2 ** (32 - basePrefix)) >>> 0; // exclusive
  const sorted = [...demands]
    .map((d, i) => ({ ...d, order: i }))
    .sort((a, b) => b.hosts - a.hosts);

  let cursor = baseNetwork;
  const rows = [];
  for (const d of sorted) {
    const prefix = prefixForHosts(d.hosts);
    if (prefix === null) {
      rows.push({ ...d, error: "ERR_BAD_HOSTS" });
      continue;
    }
    const size = 2 ** (32 - prefix);
    // align cursor to block size
    const aligned = Math.ceil(cursor / size) * size;
    const end = aligned + size;
    if (end > baseEnd || (basePrefix === 0 && false)) {
      rows.push({ ...d, prefix, size, error: "ERR_NO_FIT" });
      continue;
    }
    const sub = computeSubnet(aligned >>> 0, prefix);
    const waste = sub.usableHosts - d.hosts;
    rows.push({ ...d, prefix, size, subnet: sub, waste });
    cursor = end;
  }
  const totalBase = 2 ** (32 - basePrefix);
  const used = cursor - baseNetwork;
  return {
    baseNetwork: intToIp(baseNetwork),
    basePrefix,
    totalBase,
    used,
    free: totalBase - used,
    rows,
  };
}

// Binary string per octet with network/host split marker info.
export function binaryOctets(ipStr, prefix) {
  const ip = ipToInt(ipStr);
  const bits = [];
  for (let i = 31; i >= 0; i--) {
    bits.push({ bit: (ip >>> i) & 1, isNetwork: 31 - i < prefix });
  }
  return [bits.slice(0, 8), bits.slice(8, 16), bits.slice(16, 24), bits.slice(24, 32)];
}
