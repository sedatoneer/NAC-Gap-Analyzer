# NAC Gap Analyzer

Scans a local network, sorts the devices it finds by risk, and shows what a network access control (NAC) system would do with each one. You do not need to install a NAC to try it.

*Yerel ağı tarar, cihazları riske göre ayırır ve bir ağ erişim kontrol sisteminin hangisine ne yapacağını gösterir.*

## What it does

1. **Scan.** Runs `nmap` on the subnet. If `nmap` is missing, it loads 15 sample devices so the interface still works.
2. **Classify.** Looks at open ports, OS, vendor and hostname (port 9100 suggests a printer, 554 an IP camera) and labels each device trusted, unverified, suspicious or rogue, with the reason.
3. **Simulate.** Three policies decide what gets allowed, quarantined or blocked. Lenient blocks only rogue devices, moderate also quarantines the suspicious and unverified ones, strict lets only trusted devices in.
4. **Report.** Exports the inventory, the simulation result and recommendations as a PDF.

The results show up as a network graph and a sortable table.

## Run it

```bash
git clone https://github.com/sedatoneer/NAC-Gap-Analyzer
cd NAC-Gap-Analyzer
docker compose up --build
```

Then open http://localhost:3000. The backend uses `network_mode: host` to see the real network; on macOS and Windows it falls back to the sample devices.

Without Docker:

```bash
cd backend && pip install -r requirements.txt && uvicorn main:app --reload --port 8000
cd frontend && npm install && npm run dev
```

Scan only networks you are allowed to scan.

## Limits

- Classification uses fixed rules, so an unusual port setup can put a device in the wrong group.
- The simulation does not change anything on the network.
- There are no automated tests yet.

## Built with

Python, FastAPI, nmap, ReportLab, React, TypeScript, Tailwind CSS, D3.js, Docker.

Related: [nac-system](https://github.com/sedatoneer/nac-system), a small NAC that makes these decisions for real.
