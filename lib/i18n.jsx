"use client";

import { createContext, useContext, useEffect, useState } from "react";

export const STRINGS = {
  en: {
    tagline: "Network Planner and Security Analysis",
    footer:
      "Use the Header Inspector and DNS Lookup only on sites you own or that are publicly reachable. Subnet calculations run entirely in your browser; history is stored locally on this device.",
    // common
    share: "Share",
    copied: "Copied",
    history: "History",
    clear: "clear",
    // cidr
    cidrLabel: "IP address / prefix",
    binaryLegend: "Binary representation",
    networkBits: "network bits",
    hostBits: "host bits",
    kvNetwork: "Network address",
    kvBroadcast: "Broadcast address",
    kvMask: "Subnet mask",
    kvWildcard: "Wildcard mask",
    kvFirst: "First host",
    kvLast: "Last host",
    kvTotal: "Total addresses",
    kvUsable: "Usable hosts",
    kvClass: "Class & scope",
    classPrefix: "Class",
    scopePrivate: "Private (RFC 1918 / loopback / link-local)",
    scopePublic: "Public",
    reverseLabel: "Reverse lookup — how many hosts do you need?",
    reverseHint: "e.g. 50",
    recommendation: "Recommended",
    usableSuffix: "usable hosts",
    ERR_FORMAT: "Use IP/prefix format, e.g. 192.168.1.10/24",
    ERR_IP: "Invalid IP address",
    ERR_PREFIX: "Prefix must be 0–32",
    // vlsm
    baseLabel: "Parent network block",
    demandsLabel: "Subnet requirements",
    subnetName: "Subnet name",
    hosts: "Hosts",
    addSubnet: "Add subnet",
    removeSubnet: "Remove subnet",
    allocTitle: "Address space allocation",
    addresses: "addresses",
    used: "used",
    freeLeft: "free",
    thSubnet: "Subnet",
    thNeed: "Need",
    thNetwork: "Network",
    thRange: "Host range",
    thBroadcast: "Broadcast",
    thWaste: "Waste",
    ERR_NO_SUBNETS: "Add at least one subnet with more than 0 hosts.",
    ERR_NO_FIT: "Does not fit in the parent block",
    ERR_BAD_HOSTS: "Invalid host count",
    remaining: "Remaining",
    // header inspector
    urlLabel: "Target URL (public)",
    scan: "Scan",
    scanning: "Scanning…",
    securityScore: "Security score",
    redirect: "redirect",
    certTitle: "TLS Certificate",
    certExpireSoon: (d) => `expires in ${d} days`,
    certSubject: "Subject",
    certIssuer: "Issuer",
    certValidity: "Validity period",
    certProto: "Protocol · Remaining",
    certExpired: "expired",
    days: "days",
    rawHeaders: "Raw response headers",
    // dns
    domainLabel: "Domain name",
    lookup: "Lookup",
    querying: "Querying…",
    dohResult: "DoH query result",
    records: "records",
    noRecords: "No A/AAAA/CNAME/MX/NS/TXT records were found for this domain.",
    thName: "Name",
    thTtl: "TTL",
    thData: "Data",
    // api error codes
    RATE_LIMIT: "Too many requests. Please try again shortly.",
    BAD_BODY: "Request body must be JSON.",
    BAD_URL: "Invalid URL. Example: https://example.com",
    BAD_SCHEME: "Only http and https are supported.",
    BAD_PORT: "Only standard ports 80/443 are allowed.",
    PRIVATE: "Target resolves to a private/internal address and was blocked (anti-SSRF).",
    NXDOMAIN: "Domain could not be resolved.",
    TOO_MANY_REDIRECTS: "Too many redirects (maximum 3).",
    TIMEOUT: "Target did not respond within 6 seconds (timeout).",
    FETCH_FAIL: "Could not reach the target. Make sure the URL is publicly accessible.",
    BAD_DOMAIN: "Invalid domain name. Example: example.com",
    DNS_FAIL: "DNS resolvers could not be reached. Please try again.",
    NETWORK_FAIL: "Could not reach the server.",
  },
  id: {
    tagline: "Network Planner and Security Analysis",
    footer:
      "Gunakan Header Inspector dan DNS Lookup hanya pada situs milik sendiri atau yang dapat diakses publik. Kalkulasi subnet dijalankan sepenuhnya di browser Anda; riwayat disimpan lokal di perangkat ini.",
    share: "Bagikan",
    copied: "Tersalin",
    history: "Riwayat",
    clear: "hapus",
    cidrLabel: "Alamat IP / prefix",
    binaryLegend: "Representasi biner",
    networkBits: "bit network",
    hostBits: "bit host",
    kvNetwork: "Network address",
    kvBroadcast: "Broadcast address",
    kvMask: "Subnet mask",
    kvWildcard: "Wildcard mask",
    kvFirst: "Host pertama",
    kvLast: "Host terakhir",
    kvTotal: "Total alamat",
    kvUsable: "Host usable",
    kvClass: "Kelas & scope",
    classPrefix: "Kelas",
    scopePrivate: "Privat (RFC 1918 / loopback / link-local)",
    scopePublic: "Publik",
    reverseLabel: "Reverse lookup — butuh berapa host?",
    reverseHint: "cth: 50",
    recommendation: "Rekomendasi",
    usableSuffix: "host usable",
    ERR_FORMAT: "Format harus IP/prefix, contoh 192.168.1.10/24",
    ERR_IP: "Alamat IP tidak valid",
    ERR_PREFIX: "Prefix harus 0–32",
    baseLabel: "Blok jaringan induk",
    demandsLabel: "Kebutuhan subnet",
    subnetName: "Nama subnet",
    hosts: "Host",
    addSubnet: "Tambah subnet",
    removeSubnet: "Hapus subnet",
    allocTitle: "Alokasi ruang alamat",
    addresses: "alamat",
    used: "terpakai",
    freeLeft: "sisa",
    thSubnet: "Subnet",
    thNeed: "Butuh",
    thNetwork: "Network",
    thRange: "Range host",
    thBroadcast: "Broadcast",
    thWaste: "Waste",
    ERR_NO_SUBNETS: "Tambahkan minimal satu subnet dengan jumlah host > 0.",
    ERR_NO_FIT: "Tidak muat di blok induk",
    ERR_BAD_HOSTS: "Jumlah host tidak valid",
    remaining: "Sisa",
    urlLabel: "URL target (publik)",
    scan: "Pindai",
    scanning: "Memindai…",
    securityScore: "Skor keamanan",
    redirect: "redirect",
    certTitle: "Sertifikat TLS",
    certExpireSoon: (d) => `expire dalam ${d} hari`,
    certSubject: "Subject",
    certIssuer: "Issuer",
    certValidity: "Masa berlaku",
    certProto: "Protokol · Sisa",
    certExpired: "kedaluwarsa",
    days: "hari",
    rawHeaders: "Raw response headers",
    domainLabel: "Nama domain",
    lookup: "Lookup",
    querying: "Query…",
    dohResult: "Hasil query DoH",
    records: "record",
    noRecords: "Tidak ada record A/AAAA/CNAME/MX/NS/TXT yang ditemukan untuk domain ini.",
    thName: "Name",
    thTtl: "TTL",
    thData: "Data",
    RATE_LIMIT: "Terlalu banyak permintaan. Coba lagi sebentar lagi.",
    BAD_BODY: "Body harus JSON.",
    BAD_URL: "URL tidak valid. Contoh: https://example.com",
    BAD_SCHEME: "Hanya http dan https yang didukung.",
    BAD_PORT: "Hanya port standar 80/443 yang diizinkan.",
    PRIVATE: "Target mengarah ke alamat privat/internal dan diblokir demi keamanan (anti-SSRF).",
    NXDOMAIN: "Domain tidak dapat di-resolve.",
    TOO_MANY_REDIRECTS: "Terlalu banyak redirect (maksimal 3).",
    TIMEOUT: "Target tidak merespons dalam 6 detik (timeout).",
    FETCH_FAIL: "Gagal menghubungi target. Pastikan URL dapat diakses publik.",
    BAD_DOMAIN: "Nama domain tidak valid. Contoh: example.com",
    DNS_FAIL: "Resolver DNS tidak dapat dihubungi. Coba lagi.",
    NETWORK_FAIL: "Tidak dapat menghubungi server.",
  },
};

const LangContext = createContext({ lang: "en", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState("en"); // English by default

  useEffect(() => {
    try {
      const saved = localStorage.getItem("perimeter.lang");
      if (saved === "id" || saved === "en") setLangState(saved);
    } catch {}
  }, []);

  const setLang = (l) => {
    setLangState(l);
    try {
      localStorage.setItem("perimeter.lang", l);
    } catch {}
  };

  const t = (key, ...args) => {
    const entry = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
    return typeof entry === "function" ? entry(...args) : entry;
  };

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useT() {
  return useContext(LangContext);
}

// Map an API response to a localized error message.
export function apiError(t, data) {
  if (data?.code) return t(data.code);
  return data?.error || t("NETWORK_FAIL");
}
