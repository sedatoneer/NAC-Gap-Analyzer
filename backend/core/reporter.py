import io
import datetime
from typing import List
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from models.schemas import ScanResult, SimulationResult


DARK_BG = colors.HexColor("#0a0e1a")
SURFACE = colors.HexColor("#111827")
ACCENT_BLUE = colors.HexColor("#3b82f6")
ACCENT_GREEN = colors.HexColor("#22c55e")
ACCENT_RED = colors.HexColor("#ef4444")
ACCENT_AMBER = colors.HexColor("#f59e0b")
ACCENT_GRAY = colors.HexColor("#6b7280")
TEXT_LIGHT = colors.HexColor("#f1f5f9")
TEXT_MUTED = colors.HexColor("#94a3b8")

RISK_COLORS = {
    "trusted": ACCENT_GREEN,
    "unverified": ACCENT_AMBER,
    "suspicious": colors.HexColor("#f97316"),
    "rogue": ACCENT_RED,
    "unknown": ACCENT_GRAY,
}


def generate_report(scan_result: ScanResult, simulation_result: SimulationResult) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=0.75 * inch,
        leftMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
    )

    styles = getSampleStyleSheet()
    story = []

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        fontSize=24,
        textColor=ACCENT_BLUE,
        spaceAfter=6,
        alignment=TA_LEFT,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=11,
        textColor=TEXT_MUTED,
        spaceAfter=4,
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=14,
        textColor=ACCENT_BLUE,
        spaceBefore=18,
        spaceAfter=6,
        borderPad=4,
    )
    body_style = ParagraphStyle(
        "BodyText",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#1f2937"),
        spaceAfter=4,
        leading=14,
    )
    small_style = ParagraphStyle(
        "SmallText",
        parent=styles["Normal"],
        fontSize=8,
        textColor=colors.HexColor("#374151"),
    )

    # Header
    story.append(Paragraph("NAC Gap Analyzer", title_style))
    story.append(Paragraph("Network Access Control Gap Assessment Report", subtitle_style))
    story.append(
        Paragraph(
            f"Generated: {datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC  |  "
            f"Network: {scan_result.network}  |  "
            f"Scan Type: {scan_result.scan_type.capitalize()}",
            subtitle_style,
        )
    )
    story.append(HRFlowable(width="100%", thickness=2, color=ACCENT_BLUE, spaceAfter=12))

    # Executive Summary
    story.append(Paragraph("Executive Summary", heading_style))
    total = scan_result.total_count
    rogue_count = sum(1 for d in scan_result.devices if d.risk_level == "rogue")
    suspicious_count = sum(1 for d in scan_result.devices if d.risk_level == "suspicious")
    unverified_count = sum(1 for d in scan_result.devices if d.risk_level == "unverified")
    trusted_count = sum(1 for d in scan_result.devices if d.risk_level == "trusted")

    summary_text = (
        f"This report presents the results of an automated NAC gap assessment performed on network "
        f"<b>{scan_result.network}</b>. A total of <b>{total} devices</b> were discovered. "
        f"Of these, <b>{trusted_count}</b> are classified as trusted, <b>{unverified_count}</b> as unverified, "
        f"<b>{suspicious_count}</b> as suspicious, and <b>{rogue_count}</b> as potential rogue devices. "
        f"The NAC simulation was run at policy level <b>{simulation_result.policy_level}/100</b>, "
        f"yielding a NAC Value Score of <b>{simulation_result.nac_value_score}/100</b>."
    )
    story.append(Paragraph(summary_text, body_style))

    # Stats table
    stats_data = [
        ["Metric", "Count"],
        ["Total Devices Discovered", str(total)],
        ["Trusted Devices", str(trusted_count)],
        ["Unverified Devices", str(unverified_count)],
        ["Suspicious Devices", str(suspicious_count)],
        ["Rogue / Unknown Devices", str(rogue_count)],
        ["NAC Simulation: Allowed", str(simulation_result.summary.get("allowed", 0))],
        ["NAC Simulation: Blocked", str(simulation_result.summary.get("blocked", 0))],
        ["NAC Simulation: Quarantined", str(simulation_result.summary.get("quarantined", 0))],
        ["NAC Value Score", f"{simulation_result.nac_value_score} / 100"],
    ]
    stats_table = Table(stats_data, colWidths=[4.0 * inch, 2.0 * inch])
    stats_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), ACCENT_BLUE),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (1, 0), (1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(stats_table)

    # Device Inventory
    story.append(Paragraph("Device Inventory", heading_style))
    inv_header = ["IP Address", "Hostname", "Vendor", "OS", "Type", "Risk", "Ports"]
    inv_data = [inv_header]
    for device in scan_result.devices:
        inv_data.append([
            device.ip,
            device.hostname[:20] if device.hostname else "—",
            device.vendor[:18] if device.vendor else "Unknown",
            device.os_guess[:20] if device.os_guess else "Unknown",
            device.device_type or "unknown",
            device.risk_level or "unknown",
            str(len(device.open_ports)),
        ])

    col_widths = [1.1*inch, 1.3*inch, 1.3*inch, 1.3*inch, 0.9*inch, 0.9*inch, 0.5*inch]
    inv_table = Table(inv_data, colWidths=col_widths, repeatRows=1)

    row_styles = [
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT_BLUE),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#e2e8f0")),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]

    for i, device in enumerate(scan_result.devices, start=1):
        risk = device.risk_level or "unknown"
        rc = RISK_COLORS.get(risk, ACCENT_GRAY)
        row_styles.append(("TEXTCOLOR", (5, i), (5, i), rc))
        row_styles.append(("FONTNAME", (5, i), (5, i), "Helvetica-Bold"))

    inv_table.setStyle(TableStyle(row_styles))
    story.append(inv_table)

    # NAC Simulation Results
    story.append(Paragraph("NAC Simulation Results", heading_style))
    policy_label = "Lenient" if simulation_result.policy_level <= 30 else (
        "Moderate" if simulation_result.policy_level <= 60 else "Strict"
    )
    story.append(Paragraph(
        f"Policy Level: <b>{simulation_result.policy_level}/100 ({policy_label})</b>  |  "
        f"NAC Value Score: <b>{simulation_result.nac_value_score}/100</b>",
        body_style,
    ))

    sim_data = [
        ["Category", "Count", "Devices"],
        [
            "ALLOWED",
            str(len(simulation_result.allowed)),
            ", ".join(d.ip for d in simulation_result.allowed[:8])
            + ("..." if len(simulation_result.allowed) > 8 else ""),
        ],
        [
            "BLOCKED",
            str(len(simulation_result.blocked)),
            ", ".join(d.ip for d in simulation_result.blocked[:8])
            + ("..." if len(simulation_result.blocked) > 8 else ""),
        ],
        [
            "QUARANTINED",
            str(len(simulation_result.quarantined)),
            ", ".join(d.ip for d in simulation_result.quarantined[:8])
            + ("..." if len(simulation_result.quarantined) > 8 else ""),
        ],
        [
            "UNKNOWN",
            str(len(simulation_result.unknown)),
            ", ".join(d.ip for d in simulation_result.unknown[:8])
            + ("..." if len(simulation_result.unknown) > 8 else ""),
        ],
    ]
    sim_table = Table(sim_data, colWidths=[1.2*inch, 0.8*inch, 5.3*inch])
    sim_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT_BLUE),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#e2e8f0")),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#dcfce7")),
        ("BACKGROUND", (0, 2), (-1, 2), colors.HexColor("#fee2e2")),
        ("BACKGROUND", (0, 3), (-1, 3), colors.HexColor("#fef3c7")),
        ("BACKGROUND", (0, 4), (-1, 4), colors.HexColor("#f3f4f6")),
        ("FONTNAME", (0, 1), (0, 4), "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 1), (0, 1), ACCENT_GREEN),
        ("TEXTCOLOR", (0, 2), (0, 2), ACCENT_RED),
        ("TEXTCOLOR", (0, 3), (0, 3), ACCENT_AMBER),
        ("TEXTCOLOR", (0, 4), (0, 4), ACCENT_GRAY),
    ]))
    story.append(sim_table)

    # Recommendations
    story.append(Paragraph("Top Recommendations", heading_style))
    recs = _generate_recommendations(scan_result, simulation_result)
    for i, rec in enumerate(recs, 1):
        story.append(Paragraph(f"<b>{i}. {rec['title']}</b>", body_style))
        story.append(Paragraph(rec["detail"], small_style))
        story.append(Spacer(1, 4))

    # Footer
    story.append(Spacer(1, 20))
    story.append(HRFlowable(width="100%", thickness=1, color=ACCENT_BLUE))
    story.append(
        Paragraph(
            "Generated by NAC Gap Analyzer — Open-Source Network Access Control Assessment Tool",
            ParagraphStyle("Footer", parent=styles["Normal"], fontSize=8, textColor=TEXT_MUTED, alignment=TA_CENTER),
        )
    )

    doc.build(story)
    return buffer.getvalue()


def _generate_recommendations(scan_result: ScanResult, simulation_result: SimulationResult) -> list:
    recs = []
    devices = scan_result.devices

    rogue = [d for d in devices if d.risk_level == "rogue"]
    if rogue:
        recs.append({
            "title": "Immediately Investigate Rogue Devices",
            "detail": (
                f"Found {len(rogue)} rogue device(s) including: "
                f"{', '.join(d.ip for d in rogue)}. "
                "These devices are not in the asset inventory and exhibit suspicious port patterns. "
                "Physically locate and disconnect them immediately, then investigate for compromise."
            ),
        })

    iot_devices = [d for d in devices if d.device_type == "iot"]
    if iot_devices:
        recs.append({
            "title": "Segment IoT Devices into Dedicated VLAN",
            "detail": (
                f"Found {len(iot_devices)} IoT device(s) on the corporate network. "
                "IoT devices cannot run endpoint agents and have weak security postures. "
                "Move them to an isolated IoT VLAN with strict firewall rules and no access to internal resources."
            ),
        })

    cameras = [d for d in devices if d.device_type == "ip_camera"]
    if cameras:
        recs.append({
            "title": "Audit and Secure IP Cameras",
            "detail": (
                f"Found {len(cameras)} IP camera(s). "
                "Change default credentials immediately, disable RTSP access from corporate LAN, "
                "and place cameras on a surveillance-only VLAN. "
                "Enable TLS/HTTPS only access and review firmware for known CVEs."
            ),
        })

    printers = [d for d in devices if d.device_type == "printer"]
    if printers:
        recs.append({
            "title": "Enforce 802.1X Authentication on Printers",
            "detail": (
                f"Found {len(printers)} network printer(s) without 802.1X authentication. "
                "Printers are commonly overlooked attack vectors. "
                "Enroll them in certificate-based authentication, disable unused protocols (FTP, Telnet), "
                "and segment them on a printer VLAN."
            ),
        })

    recs.append({
        "title": "Deploy NAC with Certificate-Based 802.1X",
        "detail": (
            "Implement a full NAC solution (e.g., Cisco ISE, Aruba ClearPass, FreeRADIUS) "
            "with 802.1X port authentication. Require machine certificates for all managed endpoints. "
            f"Based on this scan, {simulation_result.summary.get('blocked', 0) + simulation_result.summary.get('quarantined', 0)} "
            "devices would be blocked or quarantined immediately upon NAC deployment."
        ),
    })

    return recs[:5]
