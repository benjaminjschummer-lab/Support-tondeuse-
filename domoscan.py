#!/usr/bin/env python3
"""
DomoScan : scanne le réseau Wi-Fi auquel vous êtes connecté pour détecter
la domotique qui y tourne (box, passerelles, prises, ampoules, enceintes…),
identifier son type et dire si elle est pilotable depuis un téléphone.

Aucune dépendance : uniquement la bibliothèque standard de Python 3.8+.

Utilisation :
    python3 domoscan.py            -> scan + rapport dans le terminal
    python3 domoscan.py --web      -> interface web (http://localhost:8765)
    python3 domoscan.py --json     -> résultat brut en JSON
"""

import argparse
import concurrent.futures as cf
import ipaddress
import json
import platform
import re
import socket
import ssl
import struct
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# ---------------------------------------------------------------------------
# Base de connaissances : type de domotique -> comment la piloter au téléphone
# ---------------------------------------------------------------------------
KB = {
    "homeassistant": ("Home Assistant", "Box domotique (hub central)", True,
                      "Appli « Home Assistant » (iOS/Android), adresse http://{ip}:8123"),
    "jeedom": ("Jeedom", "Box domotique (hub central)", True,
               "Appli « JC – Jeedom Connect » ou navigateur http://{ip}"),
    "domoticz": ("Domoticz", "Box domotique (hub central)", True,
                 "Navigateur http://{ip}:8080 ou appli « Pilot / Domoticz Lite »"),
    "openhab": ("openHAB", "Box domotique (hub central)", True, "Appli « openHAB »"),
    "iobroker": ("ioBroker", "Box domotique (hub central)", True, "Navigateur http://{ip}:8081"),
    "nodered": ("Node-RED", "Moteur d'automatisations", True, "Navigateur http://{ip}:1880"),
    "homey": ("Athom Homey", "Box domotique (hub central)", True, "Appli « Homey »"),
    "fibaro": ("Fibaro Home Center", "Box domotique Z-Wave", True, "Appli « Yubii Home »"),
    "eedomus": ("eedomus", "Box domotique", True, "Appli « eedomus »"),
    "hubitat": ("Hubitat", "Box domotique", True, "Appli « Hubitat »"),
    "gladys": ("Gladys Assistant", "Box domotique", True, "Navigateur / PWA Gladys"),
    "hue": ("Philips Hue Bridge", "Passerelle éclairage Zigbee", True, "Appli « Philips Hue »"),
    "deconz": ("deCONZ / Phoscon (ConBee)", "Passerelle Zigbee", True,
               "Appli / navigateur « Phoscon » http://{ip}"),
    "z2m": ("Zigbee2MQTT", "Passerelle Zigbee", True,
            "Interface web http://{ip}:8080 ou via Home Assistant"),
    "mqtt": ("Broker MQTT", "Bus de messages domotique", True,
             "Pas d'appli directe : via la box (Home Assistant…) ou appli « MQTT Dash »"),
    "shelly": ("Shelly", "Relais / prise / module connecté", True,
               "Appli « Shelly Smart Control » ou navigateur http://{ip}"),
    "tasmota": ("Tasmota", "Module ESP reflashé (prise, relais…)", True,
                "Navigateur http://{ip} ou via Home Assistant"),
    "esphome": ("ESPHome", "Module ESP personnalisé", True,
                "Via Home Assistant (intégration ESPHome)"),
    "wled": ("WLED", "Contrôleur ruban LED", True, "Appli « WLED » ou navigateur http://{ip}"),
    "ewelink": ("Sonoff / eWeLink", "Interrupteur / prise connectée", True, "Appli « eWeLink »"),
    "tuya": ("Tuya / Smart Life", "Objet connecté Tuya (prise, ampoule, capteur…)", True,
             "Appli « Smart Life » ou « Tuya Smart » (compte du propriétaire requis)"),
    "yeelight": ("Yeelight", "Ampoule / lampe connectée", True, "Appli « Yeelight » ou « Mi Home »"),
    "xiaomi": ("Xiaomi / Mi Home", "Objet connecté Xiaomi", True, "Appli « Mi Home » (Xiaomi Home)"),
    "kasa": ("TP-Link Kasa / Tapo", "Prise / ampoule / caméra connectée", True,
             "Appli « TP-Link Kasa » ou « Tapo »"),
    "wemo": ("Belkin WeMo", "Prise / interrupteur connecté", True, "Appli « WeMo »"),
    "lifx": ("LIFX", "Ampoule connectée", True, "Appli « LIFX »"),
    "nanoleaf": ("Nanoleaf", "Panneaux lumineux", True, "Appli « Nanoleaf »"),
    "lutron": ("Lutron Caséta", "Variateurs / volets", True, "Appli « Lutron »"),
    "tahoma": ("Somfy TaHoma", "Box volets / portail / alarme", True, "Appli « TaHoma by Somfy »"),
    "netatmo": ("Netatmo / Legrand", "Thermostat, caméra, station météo", True,
                "Appli « Netatmo » ou « Home + Control »"),
    "sonos": ("Sonos", "Enceinte connectée", True, "Appli « Sonos »"),
    "chromecast": ("Google Nest / Chromecast", "Assistant vocal / écran / Cast", True,
                   "Appli « Google Home »"),
    "echo": ("Amazon Echo / Alexa", "Assistant vocal (hub domotique)", True, "Appli « Amazon Alexa »"),
    "homekit": ("Accessoire Apple HomeKit", "Objet compatible HomeKit", True,
                "Appli « Maison » (iPhone/iPad) – code d'appairage requis s'il n'est pas déjà appairé"),
    "matter": ("Appareil Matter", "Objet domotique standard Matter", True,
               "Google Home, Apple Maison, Amazon Alexa ou SmartThings"),
    "airplay": ("Apple TV / HomePod", "Concentrateur Apple Maison possible", True,
                "Appli « Maison » (iPhone)"),
    "camera": ("Caméra IP", "Vidéosurveillance", True,
               "Appli du fabricant (ou lecteur RTSP type VLC)"),
}

# Mots-clés recherchés dans tout ce que les appareils annoncent (noms mDNS,
# en-têtes UPnP, pages web…).  Expression régulière -> clé de la KB.
KEYWORDS = [
    (r"home ?assistant", "homeassistant"), (r"jeedom", "jeedom"), (r"domoticz", "domoticz"),
    (r"openhab", "openhab"), (r"iobroker", "iobroker"), (r"node-red", "nodered"),
    (r"\bhomey\b", "homey"), (r"fibaro", "fibaro"), (r"eedomus", "eedomus"),
    (r"hubitat", "hubitat"), (r"gladys", "gladys"), (r"phoscon|deconz", "deconz"),
    (r"zigbee2mqtt", "z2m"), (r"tasmota", "tasmota"), (r"esphome", "esphome"),
    (r"shelly", "shelly"), (r"bridgeid|philips hue|hue bridge|signify", "hue"),
    (r"\bwled\b", "wled"), (r"sonoff|ewelink|itead", "ewelink"), (r"yeelight", "yeelight"),
    (r"tahoma|somfy|kizbox", "tahoma"), (r"netatmo", "netatmo"), (r"sonos", "sonos"),
    (r"\bwemo\b|belkin", "wemo"), (r"nanoleaf", "nanoleaf"), (r"\blifx\b", "lifx"),
    (r"\btuya\b|smart ?life", "tuya"), (r"xiaomi|mijia|\bmiio\b|aqara", "xiaomi"),
    (r"chromecast|google ?home|google ?nest|nest ?(hub|mini|audio)", "chromecast"),
    (r"alexa|amazon ?echo", "echo"), (r"\btapo\b|\bkasa\b", "kasa"), (r"lutron", "lutron"),
    (r"hikvision|dahua|reolink|foscam|ezviz|ipcam", "camera"),
]

# Services mDNS (Bonjour) -> clé de la KB
MDNS_TYPES = {
    "_home-assistant._tcp": "homeassistant", "_hap._tcp": "homekit", "_hap._udp": "homekit",
    "_homekit._tcp": "homekit", "_matter._tcp": "matter", "_matterc._udp": "matter",
    "_hue._tcp": "hue", "_shelly._tcp": "shelly", "_esphomelib._tcp": "esphome",
    "_googlecast._tcp": "chromecast", "_sonos._tcp": "sonos", "_airplay._tcp": "airplay",
    "_mqtt._tcp": "mqtt", "_kizbox._tcp": "tahoma", "_nanoleafapi._tcp": "nanoleaf",
    "_nanoleafms._tcp": "nanoleaf", "_amzn-wplay._tcp": "echo", "_amzn-alexa._tcp": "echo",
    "_homey._tcp": "homey", "_openhab-server._tcp": "openhab", "_lutron._tcp": "lutron",
    "_ewelink._tcp": "ewelink", "_miio._udp": "xiaomi", "_wled._tcp": "wled",
    "_aqara._tcp": "xiaomi", "_rtsp._tcp": "camera",
}
MDNS_EXTRA = ["_http._tcp", "_device-info._tcp", "_raop._tcp", "_workstation._tcp"]

# Ports TCP caractéristiques -> (clé, confiance)
PORTS = {
    8123: ("homeassistant", 2), 1883: ("mqtt", 2), 8883: ("mqtt", 2), 6053: ("esphome", 2),
    9999: ("kasa", 1), 55443: ("yeelight", 2), 1400: ("sonos", 2), 8009: ("chromecast", 2),
    6668: ("tuya", 2), 1880: ("nodered", 1), 554: ("camera", 1),
}
HTTP_PORTS = [80, 443, 8080, 8081, 8123, 1880, 3000]
SCAN_PORTS = sorted(set(PORTS) | set(HTTP_PORTS))

# Préfixes MAC (OUI) -> (indice, clé éventuelle)
OUI = {}
for p in ("24:0A:C4 30:AE:A4 84:F3:EB A4:CF:12 BC:DD:C2 CC:50:E3 DC:4F:22 EC:FA:BC 24:62:AB "
          "3C:71:BF 8C:AA:B5 C8:2B:96 E8:DB:84 48:3F:DA 34:94:54 A0:20:A6 C4:5B:BE 08:3A:F2 "
          "40:F5:20 98:F4:AB D8:BF:C0 60:01:94 5C:CF:7F 2C:F4:32 B4:E6:2D 10:52:1C 34:86:5D "
          "58:BF:25 7C:87:CE 94:B9:7E E0:98:06 F4:CF:A2 C4:4F:33").split():
    OUI[p] = ("Espressif (puce ESP : Shelly, Sonoff, Tuya, Tasmota…)", None)
for p in "00:17:88 EC:B5:FA".split():
    OUI[p] = ("Philips / Signify (Hue)", "hue")
for p in "00:0E:58 48:A6:B8 5C:AA:FD 94:9F:3E B8:E9:37 34:7E:5C 54:2A:1B 78:28:CA".split():
    OUI[p] = ("Sonos", "sonos")
for p in "D8:1F:12 10:D5:61 68:57:2D 50:8A:06 7C:F6:66 84:E3:42 FC:67:1F 38:1F:8D 1C:90:FF".split():
    OUI[p] = ("Tuya", "tuya")
for p in "04:CF:8C 28:6C:07 64:90:C1 78:11:DC 7C:49:EB 50:EC:50 44:23:7C 54:EF:44".split():
    OUI[p] = ("Xiaomi / Yeelight / Aqara", "xiaomi")
for p in "18:B4:30 64:16:66".split():
    OUI[p] = ("Google Nest", "chromecast")
for p in "70:EE:50".split():
    OUI[p] = ("Netatmo", "netatmo")
for p in "F0:27:2D 74:C2:46 68:54:FD FC:65:DE 44:65:0D 0C:47:C9 A0:02:DC".split():
    OUI[p] = ("Amazon (Echo / Alexa)", "echo")

CONF_LABEL = {1: "faible", 2: "moyenne", 3: "forte"}

# iPhone / iPad (a-Shell, iSH…) : machine du type « iPhone14,2 »
ON_IOS = platform.machine().startswith(("iPhone", "iPad", "iPod")) or sys.platform == "ios"


def max_workers(wanted=256):
    """Limite les connexions simultanées au nombre de fichiers ouvrables (256 sur iOS)."""
    try:
        import resource
        soft = resource.getrlimit(resource.RLIMIT_NOFILE)[0]
        return max(16, min(wanted, soft - 64))
    except Exception:
        return 64 if ON_IOS else wanted


# ---------------------------------------------------------------------------
# Réseau local
# ---------------------------------------------------------------------------
def local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def default_gateway():
    try:
        with open("/proc/net/route") as f:
            for line in f.readlines()[1:]:
                parts = line.split()
                if parts[1] == "00000000" and int(parts[3], 16) & 2:
                    return socket.inet_ntoa(struct.pack("<L", int(parts[2], 16)))
    except (OSError, IndexError, ValueError):
        pass
    return None


def arp_table():
    table = {}
    try:
        with open("/proc/net/arp") as f:
            for line in f.readlines()[1:]:
                parts = line.split()
                if len(parts) >= 4 and parts[3] != "00:00:00:00:00:00":
                    table[parts[0]] = parts[3].upper()
    except OSError:
        pass
    return table


# ---------------------------------------------------------------------------
# mDNS / Bonjour
# ---------------------------------------------------------------------------
def _dns_name(data, off):
    labels, end, jumped, hops = [], None, False, 0
    while True:
        length = data[off]
        if length == 0:
            off += 1
            break
        if length & 0xC0 == 0xC0:
            if not jumped:
                end = off + 2
            jumped = True
            off = ((length & 0x3F) << 8) | data[off + 1]
            hops += 1
            if hops > 40:
                raise ValueError("boucle DNS")
            continue
        labels.append(data[off + 1:off + 1 + length].decode("utf-8", "replace"))
        off += 1 + length
    return ".".join(labels), (end if jumped else off)


def _dns_query(names):
    pkt = struct.pack("!HHHHHH", 0, 0, len(names), 0, 0, 0)
    for n in names:
        for label in n.strip(".").split("."):
            b = label.encode()
            pkt += bytes([len(b)]) + b
        pkt += b"\x00" + struct.pack("!HH", 12, 1)  # PTR, IN
    return pkt


def _dns_records(data):
    _, _, qd, an, ns, ar = struct.unpack("!HHHHHH", data[:12])
    off = 12
    for _ in range(qd):
        _, off = _dns_name(data, off)
        off += 4
    for _ in range(an + ns + ar):
        name, off = _dns_name(data, off)
        rtype, _, _, rdlen = struct.unpack("!HHIH", data[off:off + 10])
        off += 10
        rd = off
        off += rdlen
        if rtype == 12:  # PTR
            yield name, "PTR", _dns_name(data, rd)[0]
        elif rtype == 33:  # SRV
            port = struct.unpack("!H", data[rd + 4:rd + 6])[0]
            yield name, "SRV", (port, _dns_name(data, rd + 6)[0])
        elif rtype == 16:  # TXT
            txt, i = [], rd
            while i < off:
                ln = data[i]
                txt.append(data[i + 1:i + 1 + ln].decode("utf-8", "replace"))
                i += 1 + ln
            yield name, "TXT", txt
        elif rtype == 1 and rdlen == 4:
            yield name, "A", socket.inet_ntoa(data[rd:rd + 4])


def _service_type(instance):
    parts = instance.split(".")
    for i in range(len(parts) - 1):
        if parts[i + 1] in ("_tcp", "_udp") and parts[i].startswith("_"):
            return parts[i] + "." + parts[i + 1]
    return None


def mdns_scan(my_ip, timeout=5.0):
    """Interroge les services Bonjour (réponses en « legacy unicast »)."""
    found = {}  # ip -> {instance: {"type":…, "port":…, "txt":…}}
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(0.3)
    try:
        sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 255)
        sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_IF, socket.inet_aton(my_ip))
    except OSError:
        pass
    asked = set(MDNS_TYPES) | set(MDNS_EXTRA)
    initial = ["_services._dns-sd._udp.local"] + [t + ".local" for t in asked]

    def send(names):
        for i in range(0, len(names), 20):
            try:
                sock.sendto(_dns_query(names[i:i + 20]), ("224.0.0.251", 5353))
            except OSError:
                pass

    send(initial)
    deadline, resent = time.time() + timeout, False
    while time.time() < deadline:
        if not resent and time.time() > deadline - timeout / 2:
            send(initial)
            resent = True
        try:
            data, (src, _) = sock.recvfrom(9000)
        except socket.timeout:
            continue
        except OSError:
            break
        new_types = []
        try:
            for name, rtype, val in _dns_records(data):
                if rtype == "PTR" and name.startswith("_services._dns-sd"):
                    st = _service_type(val)
                    if st and st not in asked:
                        asked.add(st)
                        new_types.append(st + ".local")
                    continue
                inst = val if rtype == "PTR" else name
                st = _service_type(inst)
                if not st:
                    continue
                entry = found.setdefault(src, {}).setdefault(inst, {"type": st})
                if rtype == "SRV":
                    entry["port"] = val[0]
                elif rtype == "TXT":
                    entry["txt"] = [t for t in val if t][:12]
        except (ValueError, IndexError, struct.error):
            continue
        if new_types:
            send(new_types)
    sock.close()
    return found


# ---------------------------------------------------------------------------
# SSDP / UPnP (+ Yeelight)
# ---------------------------------------------------------------------------
def ssdp_scan(timeout=4.0):
    found = {}
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(0.3)
    sock.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
    msearch = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\n"
               "MAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n").encode()
    yeelight = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1982\r\n"
                "MAN: \"ssdp:discover\"\r\nST: wifi_bulb\r\n\r\n").encode()
    for _ in range(2):
        try:
            sock.sendto(msearch, ("239.255.255.250", 1900))
            sock.sendto(yeelight, ("239.255.255.250", 1982))
        except OSError:
            pass
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            data, (src, _) = sock.recvfrom(4096)
        except socket.timeout:
            continue
        except OSError:
            break
        info = found.setdefault(src, {"st": set()})
        for line in data.decode("utf-8", "replace").split("\r\n")[1:]:
            if ":" not in line:
                continue
            k, v = line.split(":", 1)
            k, v = k.strip().lower(), v.strip()
            if k in ("st", "nt"):
                info["st"].add(v)
            elif k in ("server", "location", "model", "name", "hue-bridgeid"):
                info[k] = v
    sock.close()

    def describe(ip):
        loc = found[ip].get("location", "")
        if not loc.startswith("http"):
            return
        try:
            with urllib.request.urlopen(loc, timeout=2) as r:
                xml = r.read(65536).decode("utf-8", "replace")
        except Exception:
            return
        for tag in ("friendlyName", "manufacturer", "modelName", "modelDescription"):
            m = re.search(r"<%s>(.*?)</%s>" % (tag, tag), xml, re.S)
            if m:
                found[ip][tag] = m.group(1).strip()[:80]

    with cf.ThreadPoolExecutor(16) as ex:
        list(ex.map(describe, list(found)))
    for info in found.values():
        info["st"] = sorted(info["st"])[:8]
    return found


# ---------------------------------------------------------------------------
# Tuya : les objets Tuya diffusent leur présence en UDP 6666/6667
# ---------------------------------------------------------------------------
def tuya_listen(timeout=6.0):
    seen = set()
    socks = []
    for port in (6666, 6667):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind(("", port))
            s.settimeout(0.3)
            socks.append(s)
        except OSError:
            pass
    deadline = time.time() + timeout
    while socks and time.time() < deadline:
        for s in socks:
            try:
                _, (src, _) = s.recvfrom(2048)
                seen.add(src)
            except (socket.timeout, OSError):
                pass
    for s in socks:
        s.close()
    return seen


# ---------------------------------------------------------------------------
# Scan de ports + empreinte HTTP
# ---------------------------------------------------------------------------
def port_scan(hosts, ports, timeout=0.8):
    """Renvoie {ip: [ports ouverts]} et l'ensemble des hôtes qui ont répondu
    (même par un refus de connexion : l'appareil existe)."""
    import errno
    open_ports, alive = {}, set()
    stats = {"erreurs": 0}

    def probe(target):
        ip, port = target
        for attempt in range(6):
            s = None
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                s.settimeout(timeout)
                code = s.connect_ex((ip, port))
            except OSError as e:
                code = e.errno
            finally:
                if s:
                    s.close()
            if code in (errno.EMFILE, errno.ENFILE, errno.ENOBUFS):
                time.sleep(0.2 * (attempt + 1))  # trop de connexions ouvertes : on patiente
                continue
            if code == 0:
                return ip, port, "open"
            if code == errno.ECONNREFUSED:
                return ip, port, "refused"
            return None
        stats["erreurs"] += 1
        return None

    targets = [(h, p) for p in ports for h in hosts]
    with cf.ThreadPoolExecutor(max_workers(128)) as ex:
        for res in ex.map(probe, targets):
            if res:
                alive.add(res[0])
                if res[2] == "open":
                    open_ports.setdefault(res[0], []).append(res[1])
    return open_ports, alive, stats["erreurs"]


_SSL = ssl.create_default_context()
_SSL.check_hostname = False
_SSL.verify_mode = ssl.CERT_NONE


def http_fingerprint(ip, port):
    scheme = "https" if port in (443, 8443) else "http"
    paths = ["/"] + (["/shelly", "/api/config"] if port == 80 else [])
    texts = []
    for path in paths:
        try:
            req = urllib.request.Request("%s://%s:%d%s" % (scheme, ip, port, path),
                                         headers={"User-Agent": "DomoScan/1.0"})
            with urllib.request.urlopen(req, timeout=2.5, context=_SSL if scheme == "https" else None) as r:
                body = r.read(65536).decode("utf-8", "replace")
                server = r.headers.get("Server", "")
        except urllib.error.HTTPError as e:
            body, server = "", e.headers.get("Server", "") if e.headers else ""
        except Exception:
            continue
        title = re.search(r"<title[^>]*>(.*?)</title>", body, re.S | re.I)
        texts.append({"path": path, "server": server,
                      "title": title.group(1).strip()[:80] if title else "",
                      "body": body[:20000]})
    return ip, port, texts


# ---------------------------------------------------------------------------
# Analyse
# ---------------------------------------------------------------------------
def scan(progress=print):
    t0 = time.time()
    my_ip = local_ip()
    if my_ip.startswith("127."):
        raise RuntimeError("Pas de connexion réseau détectée. Connectez-vous au Wi-Fi.")
    net = ipaddress.ip_network(my_ip + "/24", strict=False)
    gateway = default_gateway()
    hosts = [str(h) for h in net.hosts()]
    progress("Réseau %s (votre IP : %s) – découverte en cours…" % (net, my_ip))

    with cf.ThreadPoolExecutor(4) as ex:
        f_mdns = ex.submit(mdns_scan, my_ip)
        f_ssdp = ex.submit(ssdp_scan)
        f_tuya = ex.submit(tuya_listen)
        f_ports = ex.submit(port_scan, hosts, SCAN_PORTS)
        mdns, ssdp, tuya, (ports, alive, scan_errors) = (f.result() for f in (f_mdns, f_ssdp, f_tuya, f_ports))
    progress("Analyse des interfaces web des appareils…")

    web = {}
    targets = [(ip, p) for ip, ps in ports.items() for p in ps if p in HTTP_PORTS]
    with cf.ThreadPoolExecutor(32) as ex:
        for ip, port, texts in ex.map(lambda t: http_fingerprint(*t), targets):
            if texts:
                web.setdefault(ip, {})[port] = texts
    arp = arp_table()

    devices = {}

    def dev(ip):
        return devices.setdefault(ip, {"ip": ip, "names": [], "keys": {}, "evidence": [],
                                       "ports": sorted(ports.get(ip, []))})

    def add(d, key, conf, why):
        d["keys"][key] = max(d["keys"].get(key, 0), conf)
        if why not in d["evidence"]:
            d["evidence"].append(why)

    def keywords(d, text, conf, why):
        low = text.lower()
        for rx, key in KEYWORDS:
            if re.search(rx, low):
                add(d, key, conf, why)

    for ip, services in mdns.items():
        d = dev(ip)
        for inst, info in services.items():
            label = inst.split("._")[0]
            if label and label not in d["names"]:
                d["names"].append(label)
            key = MDNS_TYPES.get(info["type"])
            if key:
                add(d, key, 3, "mDNS %s" % info["type"])
            txt = " ".join(info.get("txt", []))
            keywords(d, label + " " + txt, 2, "nom mDNS « %s »" % label)

    for ip, info in ssdp.items():
        d = dev(ip)
        if info.get("friendlyName") and info["friendlyName"] not in d["names"]:
            d["names"].append(info["friendlyName"])
        blob = " ".join(str(info.get(k, "")) for k in
                        ("server", "friendlyName", "manufacturer", "modelName",
                         "modelDescription", "model", "name", "hue-bridgeid"))
        blob += " " + " ".join(info["st"])
        keywords(d, blob, 3, "UPnP : %s" % (info.get("manufacturer") or info.get("server", "?"))[:60])
        if "wifi_bulb" in blob or "yeelight" in blob.lower():
            add(d, "yeelight", 3, "réponse découverte Yeelight")
        d["upnp"] = {k: v for k, v in info.items() if k != "location"}

    for ip in tuya:
        add(dev(ip), "tuya", 3, "diffusion UDP Tuya (6666/6667)")

    for ip, ps in ports.items():
        d = dev(ip)
        for p in ps:
            if p in PORTS:
                key, conf = PORTS[p]
                add(d, key, conf, "port %d ouvert" % p)

    for ip, byport in web.items():
        d = dev(ip)
        for port, texts in byport.items():
            for t in texts:
                if t["title"] and t["title"] not in d["names"] and t["path"] == "/":
                    d["names"].append(t["title"])
                keywords(d, " ".join((t["server"], t["title"], t["body"])), 3,
                         "page web port %d%s" % (port, t["path"] if t["path"] != "/" else ""))

    for ip, d in devices.items():
        mac = arp.get(ip)
        if mac:
            d["mac"] = mac
            hint = OUI.get(mac[:8])
            if hint:
                d["vendor"] = hint[0]
                if hint[1]:
                    add(d, hint[1], 1, "fabricant de la carte réseau : %s" % hint[0])
                elif not d["keys"]:
                    add(d, "tasmota" if 80 in d["ports"] else "tuya", 1,
                        "puce Espressif (objet connecté probable)")
    # ajoute les hôtes vus uniquement par ARP
    for ip, mac in arp.items():
        if ip in devices or ipaddress.ip_address(ip) not in net:
            continue
        hint = OUI.get(mac[:8])
        if hint:
            d = dev(ip)
            d["mac"], d["vendor"] = mac, hint[0]
            add(d, hint[1] or "tuya", 1, "fabricant de la carte réseau : %s" % hint[0])

    for ip in alive:
        dev(ip)
    if gateway is None and str(net.network_address + 1) in devices:
        gateway = str(net.network_address + 1)  # iPhone : la box est presque toujours en .1

    # Mise en forme
    result = []
    for ip, d in devices.items():
        if ip == my_ip:
            continue
        types = []
        for key, conf in sorted(d["keys"].items(), key=lambda kv: -kv[1]):
            name, cat, phone, app = KB[key]
            types.append({"key": key, "nom": name, "categorie": cat, "confiance": CONF_LABEL[conf],
                          "pilotable": phone, "comment": app.format(ip=ip)})
        result.append({
            "ip": ip, "mac": d.get("mac"), "fabricant": d.get("vendor"),
            "nom": (d["names"] or [None])[0], "autres_noms": d["names"][1:5],
            "box_internet": ip == gateway, "ports": d["ports"],
            "domotique": types, "indices": d["evidence"][:8],
        })
    result.sort(key=lambda r: (not r["domotique"], -len(r["domotique"]),
                               ipaddress.ip_address(r["ip"])))
    domo = [r for r in result if r["domotique"]]
    hubs = [t["nom"] for r in domo for t in r["domotique"]
            if "hub" in t["categorie"] or "Passerelle" in t["categorie"] or "Box" in t["categorie"]]
    return {
        "reseau": str(net), "mon_ip": my_ip, "passerelle": gateway,
        "duree_s": round(time.time() - t0, 1),
        "nb_appareils": len(result), "nb_domotique": len(domo), "erreurs_scan": scan_errors,
        "hubs": sorted(set(hubs)),
        "pilotable_telephone": any(t["pilotable"] for r in domo for t in r["domotique"]),
        "appareils": result,
    }


# ---------------------------------------------------------------------------
# Affichage terminal
# ---------------------------------------------------------------------------
def print_report(rep):
    print("\n=== DomoScan – réseau %s ===" % rep["reseau"])
    print("Votre IP : %s   Box/routeur : %s   Durée : %ss" %
          (rep["mon_ip"], rep["passerelle"] or "?", rep["duree_s"]))
    print("Appareils vus : %d   dont domotique : %d" % (rep["nb_appareils"], rep["nb_domotique"]))
    if rep.get("erreurs_scan"):
        print("(%d tests de ports n'ont pas pu être faits : limite du système)" % rep["erreurs_scan"])
    print()
    if not rep["nb_domotique"]:
        print("Aucune domotique détectée sur ce Wi-Fi.")
        if ON_IOS and not rep["nb_appareils"]:
            print("\nAucun appareil vu : vérifiez Réglages > Confidentialité > Réseau local\n"
                  "> a-Shell est bien activé, puis relancez le scan.")
    else:
        if rep["hubs"]:
            print("Box / passerelles domotiques : " + ", ".join(rep["hubs"]))
        print("Pilotable depuis votre téléphone : %s\n" %
              ("OUI (voir applis ci-dessous)" if rep["pilotable_telephone"] else "non"))
    for r in rep["appareils"]:
        if not r["domotique"]:
            continue
        print("● %s  %s%s" % (r["ip"], r["nom"] or "(sans nom)",
                              "  [box internet]" if r["box_internet"] else ""))
        if r["fabricant"]:
            print("    fabricant : %s" % r["fabricant"])
        for t in r["domotique"]:
            print("    → %s – %s (confiance %s)" % (t["nom"], t["categorie"], t["confiance"]))
            print("      📱 %s" % t["comment"])
        print("    indices : %s\n" % "; ".join(r["indices"]))
    others = [r for r in rep["appareils"] if not r["domotique"]]
    if others:
        print("Autres appareils (non domotiques ou non identifiés) :")
        for r in others:
            print("  - %s  %s%s %s" % (r["ip"], r["nom"] or "appareil non identifié",
                                       " [box internet]" if r["box_internet"] else "",
                                       ("ports " + ",".join(map(str, r["ports"]))) if r["ports"] else ""))
    print("\nRappel : ne pilotez que des équipements qui vous appartiennent ou pour lesquels "
          "vous avez l'autorisation du propriétaire.")


# ---------------------------------------------------------------------------
# Interface web (utilisable depuis le navigateur du téléphone)
# ---------------------------------------------------------------------------
PAGE = r"""<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DomoScan</title>
<style>
:root{--bg:#f4f6f8;--card:#fff;--ink:#1b2430;--mute:#66707c;--acc:#0a7d5a;--warn:#b26a00;--line:#e2e6ea}
@media (prefers-color-scheme:dark){:root{--bg:#11161c;--card:#1a2129;--ink:#e6ebf0;--mute:#93a0ad;--acc:#3ccf9b;--warn:#f0b04a;--line:#2a333d}}
*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink)}
main{max-width:760px;margin:0 auto;padding:20px 16px 60px}
h1{font-size:1.6rem;margin:0 0 4px}p.sub{margin:0 0 18px;color:var(--mute)}
button{width:100%;padding:16px;font-size:1.1rem;font-weight:600;border:0;border-radius:14px;background:var(--acc);color:#fff;cursor:pointer}
button:disabled{opacity:.6}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-top:12px}
.sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-top:16px}
.sum div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.sum b{display:block;font-size:1.4rem}.sum span{color:var(--mute);font-size:.85rem}
.verdict{font-weight:600;font-size:1.05rem}.ok{color:var(--acc)}.no{color:var(--mute)}
.ip{font-family:ui-monospace,monospace;color:var(--mute);font-size:.9rem}
.t{border-top:1px solid var(--line);padding-top:8px;margin-top:8px}
.tag{display:inline-block;font-size:.75rem;padding:2px 8px;border-radius:20px;border:1px solid var(--line);color:var(--mute);margin-left:6px}
.app{color:var(--acc)}.ev{color:var(--mute);font-size:.82rem;margin-top:8px}
details{margin-top:16px}summary{cursor:pointer;color:var(--mute)}
.spin{display:inline-block;width:1em;height:1em;border:2px solid #fff;border-right-color:transparent;border-radius:50%;animation:s 1s linear infinite;vertical-align:-2px;margin-right:8px}
@keyframes s{to{transform:rotate(360deg)}}
</style></head><body><main>
<h1>DomoScan</h1><p class="sub">Détecte la domotique présente sur le Wi-Fi auquel vous êtes connecté.</p>
<button id="go" onclick="go()">Scanner mon Wi-Fi</button>
<div id="out"></div>
</main><script>
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
async function go(){
 const b=document.getElementById('go'),o=document.getElementById('out');
 b.disabled=true;b.innerHTML='<span class="spin"></span>Scan en cours (≈20 s)…';o.innerHTML='';
 try{const r=await fetch('/api/scan');const d=await r.json();if(d.erreur)throw new Error(d.erreur);render(d)}
 catch(e){o.innerHTML='<div class="card">Erreur : '+esc(e.message)+'</div>'}
 b.disabled=false;b.textContent='Relancer le scan';
}
function render(d){
 let h='<div class="sum"><div><b>'+d.nb_domotique+'</b><span>appareils domotiques</span></div>'+
  '<div><b>'+d.nb_appareils+'</b><span>appareils vus</span></div>'+
  '<div><b>'+esc(d.reseau)+'</b><span>réseau</span></div></div>';
 h+='<div class="card verdict '+(d.nb_domotique?'ok':'no')+'">'+(d.nb_domotique?
   ('Domotique détectée'+(d.hubs.length?' – box/passerelle : '+esc(d.hubs.join(', ')):'')+
   '<br>Pilotable depuis le téléphone : '+(d.pilotable_telephone?'OUI':'non')):
   'Aucune domotique détectée sur ce Wi-Fi.')+'</div>';
 for(const a of d.appareils.filter(a=>a.domotique.length)){
  h+='<div class="card"><b>'+esc(a.nom||'Appareil sans nom')+'</b>'+(a.box_internet?'<span class="tag">box internet</span>':'')+
   '<div class="ip">'+esc(a.ip)+(a.mac?' · '+esc(a.mac):'')+(a.fabricant?' · '+esc(a.fabricant):'')+'</div>';
  for(const t of a.domotique)h+='<div class="t"><b>'+esc(t.nom)+'</b><span class="tag">confiance '+esc(t.confiance)+'</span><br>'+
   esc(t.categorie)+'<br><span class="app">📱 '+esc(t.comment)+'</span></div>';
  h+='<div class="ev">Indices : '+esc(a.indices.join(' ; '))+'</div></div>';
 }
 const o2=d.appareils.filter(a=>!a.domotique.length);
 if(o2.length){h+='<details><summary>Autres appareils ('+o2.length+')</summary>';
  for(const a of o2)h+='<div class="card"><b>'+esc(a.nom||'Appareil')+'</b>'+(a.box_internet?'<span class="tag">box internet</span>':'')+
   '<div class="ip">'+esc(a.ip)+(a.ports.length?' · ports '+a.ports.join(', '):'')+'</div></div>';
  h+='</details>'}
 h+='<p class="sub" style="margin-top:20px">Scan en '+d.duree_s+' s. Ne pilotez que des équipements qui vous appartiennent ou avec l\'accord du propriétaire.</p>';
 document.getElementById('out').innerHTML=h;
}
</script></body></html>"""

_scan_lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, ctype):
        data = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.startswith("/api/scan"):
            with _scan_lock:
                try:
                    rep = scan(progress=lambda m: print("[scan]", m))
                    self._send(200, json.dumps(rep, ensure_ascii=False), "application/json; charset=utf-8")
                except Exception as e:
                    self._send(500, json.dumps({"erreur": str(e)}, ensure_ascii=False),
                               "application/json; charset=utf-8")
        elif self.path in ("/", "/index.html"):
            self._send(200, PAGE, "text/html; charset=utf-8")
        else:
            self._send(404, "introuvable", "text/plain; charset=utf-8")

    def log_message(self, *args):
        pass


def main():
    ap = argparse.ArgumentParser(description="Détecte la domotique sur votre réseau Wi-Fi.")
    ap.add_argument("--web", action="store_true", help="lance l'interface web")
    ap.add_argument("--port", type=int, default=8765, help="port de l'interface web (8765)")
    ap.add_argument("--lan", action="store_true",
                    help="rend l'interface web accessible aux autres appareils du réseau")
    ap.add_argument("--json", action="store_true", help="sortie JSON")
    args = ap.parse_args()

    if args.web:
        host = "0.0.0.0" if args.lan else "127.0.0.1"
        srv = ThreadingHTTPServer((host, args.port), Handler)
        print("DomoScan prêt : ouvrez http://%s:%d dans votre navigateur"
              % (local_ip() if args.lan else "localhost", args.port))
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
        return
    try:
        rep = scan(progress=(lambda m: None) if args.json else print)
    except RuntimeError as e:
        sys.exit(str(e))
    if args.json:
        print(json.dumps(rep, ensure_ascii=False, indent=2))
    else:
        print_report(rep)


if __name__ == "__main__":
    main()
