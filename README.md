# NAC Gap Analyzer

**Open-Source Network Access Control Gap Assessment Tool**

> See what's hiding on your network — and what a NAC system would fix.

---

## What Is This?

NAC Gap Analyzer scans your local network, fingerprints every device it finds, classifies risk levels, and then **simulates exactly what a Network Access Control system would enforce** — without requiring you to deploy any NAC infrastructure.

It answers the question every security team needs answered before a NAC project: *"How bad is our current exposure, and what would NAC actually fix?"*

---

## Features

- **Network Discovery** — Uses nmap for real scans or built-in mock data (15 realistic devices) for demo/dev
- **Device Fingerprinting** — Classifies workstations, servers, printers, IP cameras, VoIP phones, IoT devices, mobile devices
- **Risk Classification** — Labels every device as Trusted / Unverified / Suspicious / Rogue based on ports, OS, vendor, and hostname
- **D3.js Force Graph** — Interactive network topology with color-coded risk nodes, glow effects, pulsing rogue indicators, hover tooltips
- **NAC Policy Simulator** — Real-time slider (Lenient → Moderate → Strict) shows instantly how many devices would be allowed/blocked/quarantined
- **NAC Value Score** — Animated circular gauge measuring how much a NAC deployment would improve your security posture
- **Sortable Device Table** — Filter by risk level, sort by any column, expand rows for port details and risk reasons
- **PDF Report Generation** — Executive summary, full inventory table, simulation results, and top 5 recommendations
- **Dark Security Dashboard UI** — Professional dark theme with glowing accents, no light mode needed

---

## Quick Start

### Docker (recommended)

```bash
git clone https://github.com/sedatoneer/NAC-Gap-Analyzer
cd nac-gap-analyzer
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000)

> Note: `network_mode: host` in docker-compose.yml is required for the backend to see your real network interfaces. On macOS/Windows this will fall back to mock data automatically.

---

### Manual (development)

**Backend:**
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Frontend runs on [http://localhost:3000](http://localhost:3000), API proxied to `:8000`.

---

## How It Works

**1. Scan**
The backend runs `nmap` on your local subnet with OS detection and service fingerprinting. If nmap is not installed, 15 realistic mock devices are returned automatically so you can still explore the full UI.

**2. Fingerprint**
Each discovered device is analyzed: open ports are matched against known signatures (port 9100 = printer, port 554 = IP camera, port 1883 = IoT MQTT, etc.), OS hints and MAC vendor prefixes are checked, and a risk level is assigned with specific reasons.

**3. Simulate**
The policy slider lets you instantly see what a NAC at "Lenient", "Moderate", or "Strict" enforcement would do to each device. Hit "Apply Simulation" to get the full server-side breakdown and update the NAC Value Score gauge.

---

## Why This Matters

Most organizations don't know what's on their network. IoT devices, personal phones, unmanaged printers, and rogue access points sit on the same VLAN as domain controllers and file servers. NAC solves this — but procurement teams and CISOs need to justify the investment first.

NAC Gap Analyzer gives you:
- A concrete count of non-compliant devices before any deployment
- Visual proof of the attack surface
- A risk score and recommendations for the executive report
- Simulation results that map directly to NAC vendor pitch conversations

---

## Screenshots

*(Coming soon — run the tool locally to see the live UI)*

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.11, FastAPI, nmap, psutil, netifaces |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v4 |
| Visualization | D3.js v7 force simulation |
| PDF | ReportLab |
| Containerization | Docker, Docker Compose |

---

## License

MIT — use freely, contribute back if you improve it.
