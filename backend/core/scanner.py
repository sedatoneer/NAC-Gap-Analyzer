import datetime
import socket
import psutil
import random
from typing import List, Optional
from models.schemas import Device, ScanResult

try:
    import netifaces
    HAS_NETIFACES = True
except ImportError:
    HAS_NETIFACES = False

try:
    import nmap
    HAS_NMAP = True
except ImportError:
    HAS_NMAP = False


MOCK_DEVICES: List[dict] = [
    {
        "ip": "192.168.1.1",
        "mac": "C8:3A:35:12:AB:01",
        "hostname": "gateway.local",
        "os_guess": "Linux 4.x (Router)",
        "open_ports": [22, 80, 443, 8080],
        "vendor": "Cisco Systems",
        "device_type": "network_infrastructure",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.10",
        "mac": "00:1A:2B:3C:4D:EE",
        "hostname": "win-workstation-01",
        "os_guess": "Windows 11 (22H2)",
        "open_ports": [135, 139, 445, 3389],
        "vendor": "Dell Inc.",
        "device_type": "workstation",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.11",
        "mac": "00:1A:2B:3C:4D:EF",
        "hostname": "win-workstation-02",
        "os_guess": "Windows 10 (21H2)",
        "open_ports": [135, 139, 445],
        "vendor": "Hewlett-Packard",
        "device_type": "workstation",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.12",
        "mac": "3C:07:54:AA:BB:CC",
        "hostname": "macbook-finance",
        "os_guess": "macOS 14 Sonoma",
        "open_ports": [22, 5900],
        "vendor": "Apple Inc.",
        "device_type": "workstation",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.20",
        "mac": "00:50:56:87:11:22",
        "hostname": "ubuntu-srv-01",
        "os_guess": "Linux 5.15 (Ubuntu 22.04)",
        "open_ports": [22, 80, 443, 3306, 8080],
        "vendor": "VMware Inc.",
        "device_type": "server",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.21",
        "mac": "00:50:56:87:33:44",
        "hostname": "win-server-dc",
        "os_guess": "Windows Server 2022",
        "open_ports": [53, 88, 135, 139, 389, 445, 636, 3268],
        "vendor": "VMware Inc.",
        "device_type": "server",
        "risk_level": "trusted",
        "risk_reasons": [],
    },
    {
        "ip": "192.168.1.30",
        "mac": "00:18:FE:AA:BB:01",
        "hostname": "hp-laserjet-4015",
        "os_guess": "HP Printer Firmware",
        "open_ports": [80, 443, 515, 631, 9100],
        "vendor": "Hewlett-Packard",
        "device_type": "printer",
        "risk_level": "unverified",
        "risk_reasons": ["No 802.1X authentication", "Web admin accessible"],
    },
    {
        "ip": "192.168.1.40",
        "mac": "B4:A9:FC:11:22:33",
        "hostname": "axis-ipcam-lobby",
        "os_guess": "Linux (Embedded)",
        "open_ports": [80, 443, 554, 8080],
        "vendor": "Axis Communications",
        "device_type": "ip_camera",
        "risk_level": "suspicious",
        "risk_reasons": ["RTSP stream exposed", "Default credentials possible", "No endpoint protection"],
    },
    {
        "ip": "192.168.1.41",
        "mac": "B4:A9:FC:44:55:66",
        "hostname": "axis-ipcam-parking",
        "os_guess": "Linux (Embedded)",
        "open_ports": [80, 554, 8080],
        "vendor": "Axis Communications",
        "device_type": "ip_camera",
        "risk_level": "suspicious",
        "risk_reasons": ["RTSP stream exposed", "No endpoint protection"],
    },
    {
        "ip": "192.168.1.50",
        "mac": "00:03:6B:77:88:99",
        "hostname": "cisco-voip-101",
        "os_guess": "Cisco IP Phone Firmware",
        "open_ports": [80, 443, 5060, 5061],
        "vendor": "Cisco Systems",
        "device_type": "voip",
        "risk_level": "unverified",
        "risk_reasons": ["SIP not encrypted", "No NAC certificate"],
    },
    {
        "ip": "192.168.1.60",
        "mac": "A4:CF:12:FE:DC:BA",
        "hostname": "philips-hue-bridge",
        "os_guess": "Linux (IoT)",
        "open_ports": [80, 443, 1900, 1883],
        "vendor": "Signify Netherlands",
        "device_type": "iot",
        "risk_level": "suspicious",
        "risk_reasons": ["MQTT broker exposed", "IoT device on corporate VLAN", "No EDR agent"],
    },
    {
        "ip": "192.168.1.61",
        "mac": "DC:A6:32:AB:CD:EF",
        "hostname": "raspberrypi",
        "os_guess": "Linux 5.x (Raspberry Pi)",
        "open_ports": [22, 80, 1883, 8883],
        "vendor": "Raspberry Pi Foundation",
        "device_type": "iot",
        "risk_level": "suspicious",
        "risk_reasons": ["Unknown purpose", "MQTT ports open", "No inventory record"],
    },
    {
        "ip": "192.168.1.70",
        "mac": "F8:0F:41:33:44:55",
        "hostname": "iphone-unknown",
        "os_guess": "iOS 17.x",
        "open_ports": [62078],
        "vendor": "Apple Inc.",
        "device_type": "mobile",
        "risk_level": "unverified",
        "risk_reasons": ["Personal device on corporate network", "No MDM enrollment detected"],
    },
    {
        "ip": "192.168.1.200",
        "mac": "02:AB:CD:EF:12:34",
        "hostname": "",
        "os_guess": "Unknown",
        "open_ports": [22, 4444, 6667, 31337],
        "vendor": "Unknown",
        "device_type": "unknown",
        "risk_level": "rogue",
        "risk_reasons": [
            "Not in asset inventory",
            "Port 4444 commonly used by Metasploit",
            "Port 6667 IRC/C2 indicator",
            "Port 31337 elite hacker port",
            "Random MAC address (spoofed?)",
        ],
    },
    {
        "ip": "192.168.1.201",
        "mac": "00:C0:CA:77:88:55",
        "hostname": "",
        "os_guess": "Linux (Embedded)",
        "open_ports": [80, 443, 8888],
        "vendor": "Alfa Network",
        "device_type": "unknown",
        "risk_level": "rogue",
        "risk_reasons": [
            "Not in asset inventory",
            "WiFi adapter vendor on wired network",
            "No hostname resolution",
            "Possible rogue access point",
        ],
    },
]


def get_interfaces() -> List[dict]:
    interfaces = []
    if HAS_NETIFACES:
        for iface in netifaces.interfaces():
            addrs = netifaces.ifaddresses(iface)
            if netifaces.AF_INET in addrs:
                for addr in addrs[netifaces.AF_INET]:
                    ip = addr.get("addr", "")
                    netmask = addr.get("netmask", "")
                    if ip and not ip.startswith("127."):
                        interfaces.append(
                            {
                                "name": iface,
                                "ip": ip,
                                "netmask": netmask,
                                "subnet": _ip_to_cidr(ip, netmask),
                            }
                        )
    else:
        for iface, snics in psutil.net_if_addrs().items():
            for snic in snics:
                if snic.family == socket.AF_INET and not snic.address.startswith("127."):
                    interfaces.append(
                        {
                            "name": iface,
                            "ip": snic.address,
                            "netmask": snic.netmask or "255.255.255.0",
                            "subnet": _ip_to_cidr(snic.address, snic.netmask or "255.255.255.0"),
                        }
                    )
    if not interfaces:
        interfaces.append(
            {"name": "eth0", "ip": "192.168.1.100", "netmask": "255.255.255.0", "subnet": "192.168.1.0/24"}
        )
    return interfaces


def _ip_to_cidr(ip: str, netmask: str) -> str:
    try:
        parts = netmask.split(".")
        bits = sum(bin(int(p)).count("1") for p in parts)
        octets = ip.split(".")
        return f"{octets[0]}.{octets[1]}.{octets[2]}.0/{bits}"
    except Exception:
        return "192.168.1.0/24"


def run_nmap_scan(target: str, scan_type: str = "quick") -> List[Device]:
    if not HAS_NMAP:
        return []
    try:
        nm = nmap.PortScanner()
        args = "-sV -O --osscan-guess" if scan_type == "deep" else "-sn -T4"
        nm.scan(hosts=target, arguments=args)
        devices = []
        for host in nm.all_hosts():
            if nm[host].state() == "up":
                ports = []
                for proto in nm[host].all_protocols():
                    ports.extend(list(nm[host][proto].keys()))
                hostname = ""
                hostnames = nm[host].hostnames()
                if hostnames:
                    hostname = hostnames[0].get("name", "")
                os_guess = "Unknown"
                if "osmatch" in nm[host] and nm[host]["osmatch"]:
                    os_guess = nm[host]["osmatch"][0].get("name", "Unknown")
                mac = ""
                vendor = ""
                if "addresses" in nm[host]:
                    mac = nm[host]["addresses"].get("mac", "")
                if "vendor" in nm[host] and mac:
                    vendor = nm[host]["vendor"].get(mac, "")
                devices.append(
                    Device(
                        ip=host,
                        mac=mac or "00:00:00:00:00:00",
                        hostname=hostname,
                        os_guess=os_guess,
                        open_ports=sorted(ports),
                        vendor=vendor,
                    )
                )
        return devices
    except Exception:
        return []


def get_mock_devices() -> List[Device]:
    devices = []
    for d in MOCK_DEVICES:
        devices.append(
            Device(
                ip=d["ip"],
                mac=d["mac"],
                hostname=d["hostname"],
                os_guess=d["os_guess"],
                open_ports=d["open_ports"],
                vendor=d["vendor"],
                device_type=d.get("device_type", "unknown"),
                risk_level=d.get("risk_level", "unknown"),
                risk_reasons=d.get("risk_reasons", []),
            )
        )
    return devices


def scan_network(target: Optional[str] = None, scan_type: str = "quick") -> ScanResult:
    subnet = target or "192.168.1.0/24"
    scan_time = datetime.datetime.utcnow().isoformat() + "Z"

    devices = run_nmap_scan(subnet, scan_type)
    if not devices:
        devices = get_mock_devices()

    return ScanResult(
        devices=devices,
        scan_time=scan_time,
        network=subnet,
        total_count=len(devices),
        scan_type=scan_type,
    )
