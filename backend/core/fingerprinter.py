from typing import List
from models.schemas import Device


PORT_SIGNATURES = {
    9100: ("printer", "Raw printing port detected"),
    515: ("printer", "LPD/LPR printing port detected"),
    631: ("printer", "IPP printing port detected"),
    5060: ("voip", "SIP signaling port detected"),
    5061: ("voip", "SIP-TLS port detected"),
    554: ("ip_camera", "RTSP streaming port detected"),
    1883: ("iot", "MQTT broker port detected (unencrypted)"),
    8883: ("iot", "MQTT-TLS port detected"),
    1900: ("iot", "UPnP port detected"),
    53: ("network_infrastructure", "DNS server port detected"),
    67: ("network_infrastructure", "DHCP server port detected"),
    161: ("network_infrastructure", "SNMP port detected"),
    179: ("network_infrastructure", "BGP routing port detected"),
    3389: ("workstation", "RDP port detected"),
    5900: ("workstation", "VNC port detected"),
    3306: ("server", "MySQL database port detected"),
    5432: ("server", "PostgreSQL database port detected"),
    1433: ("server", "MSSQL database port detected"),
    27017: ("server", "MongoDB port detected"),
    6379: ("server", "Redis port detected"),
    8080: ("server", "HTTP alternate port"),
    8443: ("server", "HTTPS alternate port"),
}

OS_SIGNATURES = {
    "windows server": "server",
    "ubuntu": "server",
    "centos": "server",
    "red hat": "server",
    "debian": "server",
    "windows 10": "workstation",
    "windows 11": "workstation",
    "windows xp": "workstation",
    "macos": "workstation",
    "mac os x": "workstation",
    "ios": "mobile",
    "android": "mobile",
    "router": "network_infrastructure",
    "cisco ios": "network_infrastructure",
    "junos": "network_infrastructure",
    "fortios": "network_infrastructure",
    "hp printer": "printer",
    "embedded": "iot",
    "raspberry pi": "iot",
}

VENDOR_SIGNATURES = {
    "cisco": "network_infrastructure",
    "juniper": "network_infrastructure",
    "aruba": "network_infrastructure",
    "fortinet": "network_infrastructure",
    "palo alto": "network_infrastructure",
    "axis": "ip_camera",
    "hikvision": "ip_camera",
    "dahua": "ip_camera",
    "hanwha": "ip_camera",
    "hewlett-packard": "printer",
    "hp": "printer",
    "xerox": "printer",
    "lexmark": "printer",
    "brother": "printer",
    "canon": "printer",
    "apple": None,
    "samsung": None,
    "signify": "iot",
    "philips": "iot",
    "raspberry pi": "iot",
    "espressif": "iot",
    "particle": "iot",
    "vmware": "server",
    "dell": "workstation",
    "lenovo": "workstation",
    "asus": "workstation",
}

ROGUE_PORTS = {4444, 6667, 6668, 6669, 31337, 1337, 12345, 54321, 9999, 5555}

HIGH_RISK_PORTS = {23, 21, 69, 512, 513, 514, 2323}


def classify_device_type(device: Device) -> str:
    if device.device_type and device.device_type not in ("unknown", ""):
        return device.device_type

    port_votes: dict[str, int] = {}
    for port in device.open_ports:
        if port in PORT_SIGNATURES:
            dtype, _ = PORT_SIGNATURES[port]
            port_votes[dtype] = port_votes.get(dtype, 0) + 1

    os_lower = device.os_guess.lower()
    for keyword, dtype in OS_SIGNATURES.items():
        if keyword in os_lower:
            if dtype:
                port_votes[dtype] = port_votes.get(dtype, 0) + 2
            break

    vendor_lower = device.vendor.lower()
    for keyword, dtype in VENDOR_SIGNATURES.items():
        if keyword in vendor_lower and dtype:
            port_votes[dtype] = port_votes.get(dtype, 0) + 2
            break

    hostname_lower = device.hostname.lower()
    hostname_hints = {
        "printer": "printer",
        "print": "printer",
        "cam": "ip_camera",
        "camera": "ip_camera",
        "nvr": "ip_camera",
        "dvr": "ip_camera",
        "voip": "voip",
        "phone": "voip",
        "router": "network_infrastructure",
        "switch": "network_infrastructure",
        "gateway": "network_infrastructure",
        "fw": "network_infrastructure",
        "firewall": "network_infrastructure",
        "server": "server",
        "srv": "server",
        "dc": "server",
        "workstation": "workstation",
        "laptop": "workstation",
        "desktop": "workstation",
        "mobile": "mobile",
        "iphone": "mobile",
        "android": "mobile",
        "ipad": "mobile",
    }
    for hint, dtype in hostname_hints.items():
        if hint in hostname_lower:
            port_votes[dtype] = port_votes.get(dtype, 0) + 1

    if port_votes:
        return max(port_votes, key=lambda k: port_votes[k])
    return "unknown"


def assess_risk(device: Device, device_type: str) -> tuple[str, list[str]]:
    if device.risk_level and device.risk_level not in ("unknown", ""):
        return device.risk_level, device.risk_reasons or []

    reasons: list[str] = []
    risk_score = 0

    rogue_hits = set(device.open_ports) & ROGUE_PORTS
    if rogue_hits:
        reasons.append(f"Suspicious ports detected: {', '.join(str(p) for p in rogue_hits)}")
        risk_score += 40

    high_risk_hits = set(device.open_ports) & HIGH_RISK_PORTS
    if high_risk_hits:
        reasons.append(f"Insecure legacy ports open: {', '.join(str(p) for p in high_risk_hits)}")
        risk_score += 20

    if not device.hostname:
        reasons.append("No hostname resolution — device may not be in DNS")
        risk_score += 10

    if not device.vendor or device.vendor.lower() in ("unknown", ""):
        reasons.append("Unknown MAC vendor — possible spoofed MAC")
        risk_score += 15

    if device_type == "iot":
        reasons.append("IoT device on corporate network — no endpoint protection possible")
        risk_score += 20

    if device_type == "mobile":
        reasons.append("Personal mobile device — likely no MDM enrollment")
        risk_score += 15

    if device_type == "ip_camera":
        reasons.append("IP camera — potential for unauthorized surveillance or compromise")
        risk_score += 15
        if 554 in device.open_ports:
            reasons.append("RTSP stream is openly accessible")
            risk_score += 10

    if device_type == "printer":
        reasons.append("Network printer — often lacks 802.1X and patch management")
        risk_score += 10

    if device_type == "voip":
        if 5060 in device.open_ports:
            reasons.append("Unencrypted SIP (port 5060) — susceptible to eavesdropping")
            risk_score += 15

    if 1883 in device.open_ports:
        reasons.append("Unencrypted MQTT (port 1883) — IoT data exposed in transit")
        risk_score += 15

    if device_type in ("network_infrastructure", "server", "workstation") and not reasons:
        return "trusted", []

    if risk_score >= 40:
        return "rogue", reasons
    elif risk_score >= 20:
        return "suspicious", reasons
    elif risk_score > 0:
        return "unverified", reasons
    else:
        return "trusted", []


def fingerprint_devices(devices: list) -> list:
    result = []
    for device in devices:
        if isinstance(device, dict):
            from models.schemas import Device as DeviceModel
            device = DeviceModel(**device)

        device_type = classify_device_type(device)
        risk_level, risk_reasons = assess_risk(device, device_type)

        enriched = Device(
            ip=device.ip,
            mac=device.mac,
            hostname=device.hostname,
            os_guess=device.os_guess,
            open_ports=device.open_ports,
            vendor=device.vendor,
            device_type=device_type,
            risk_level=risk_level,
            risk_reasons=risk_reasons,
        )
        result.append(enriched)
    return result
