from typing import List
from models.schemas import Device, SimulationResult


def simulate_nac(devices: List[Device], policy_level: int) -> SimulationResult:
    allowed: List[Device] = []
    blocked: List[Device] = []
    quarantined: List[Device] = []
    unknown: List[Device] = []

    for device in devices:
        risk = device.risk_level or "unknown"

        if policy_level <= 30:
            # Lenient: block only rogue devices
            if risk == "rogue":
                blocked.append(device)
            elif risk == "unknown":
                unknown.append(device)
            else:
                allowed.append(device)

        elif policy_level <= 60:
            # Moderate: quarantine suspicious/unverified, block rogue
            if risk == "rogue":
                blocked.append(device)
            elif risk in ("suspicious", "unverified"):
                quarantined.append(device)
            elif risk == "unknown":
                unknown.append(device)
            else:
                allowed.append(device)

        else:
            # Strict: only trusted devices allowed, everything else blocked/quarantined
            if risk == "trusted":
                allowed.append(device)
            elif risk == "rogue":
                blocked.append(device)
            elif risk in ("suspicious", "unverified"):
                quarantined.append(device)
            else:
                unknown.append(device)

    nac_value_score = _calculate_nac_value_score(devices, policy_level, blocked, quarantined)

    summary = {
        "allowed": len(allowed),
        "blocked": len(blocked),
        "quarantined": len(quarantined),
        "unknown": len(unknown),
        "total": len(devices),
    }

    return SimulationResult(
        allowed=allowed,
        blocked=blocked,
        quarantined=quarantined,
        unknown=unknown,
        summary=summary,
        nac_value_score=nac_value_score,
        policy_level=policy_level,
    )


def _calculate_nac_value_score(
    devices: List[Device],
    policy_level: int,
    blocked: List[Device],
    quarantined: List[Device],
) -> int:
    if not devices:
        return 0

    total = len(devices)
    high_risk_count = sum(
        1 for d in devices if d.risk_level in ("rogue", "suspicious")
    )
    controlled = len(blocked) + len(quarantined)

    if total == 0:
        return 0

    threat_ratio = high_risk_count / total
    control_effectiveness = controlled / max(high_risk_count, 1)
    policy_factor = policy_level / 100.0

    score = int(
        (threat_ratio * 40)
        + (control_effectiveness * policy_factor * 40)
        + (policy_factor * 20)
    )

    return min(max(score, 0), 100)
