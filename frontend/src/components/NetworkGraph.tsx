import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { Device } from "../types";

interface Props {
  devices: Device[];
  onSelectDevice?: (device: Device | null) => void;
}

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  device: Device;
  isGateway: boolean;
  radius: number;
  strokeColor: string;
}

interface LinkDatum {
  source: string | NodeDatum;
  target: string | NodeDatum;
  color: string;
}

const RISK_STROKE: Record<string, string> = {
  trusted:    "#3fb950",
  unverified: "#d29922",
  suspicious: "#f0883e",
  rogue:      "#f85149",
  unknown:    "#484f58",
};

// Short type codes shown inside nodes
const TYPE_CODE: Record<string, string> = {
  workstation:            "WS",
  server:                 "SRV",
  printer:                "PRT",
  ip_camera:              "CAM",
  voip:                   "VoIP",
  iot:                    "IoT",
  mobile:                 "MOB",
  network_infrastructure: "GW",
  unknown:                "?",
};

export default function NetworkGraph({ devices, onSelectDevice }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; device: Device } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || devices.length === 0) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;
    const cx = width / 2;
    const cy = height / 2;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    const defs = svg.append("defs");

    // Subtle drop shadow only — no neon glow
    const shadow = defs.append("filter").attr("id", "shadow").attr("x", "-20%").attr("y", "-20%").attr("width", "140%").attr("height", "140%");
    shadow.append("feDropShadow").attr("dx", 0).attr("dy", 1).attr("stdDeviation", 2).attr("flood-color", "#000").attr("flood-opacity", 0.5);

    // Background
    svg.append("rect").attr("width", width).attr("height", height).attr("fill", "#0d1117");

    // Subtle dot grid
    const dotPattern = defs.append("pattern").attr("id", "dots").attr("width", 24).attr("height", 24).attr("patternUnits", "userSpaceOnUse");
    dotPattern.append("circle").attr("cx", 0).attr("cy", 0).attr("r", 0.8).attr("fill", "#21262d");
    svg.append("rect").attr("width", width).attr("height", height).attr("fill", "url(#dots)");

    // Nodes
    const gateway = devices.find((d) => d.device_type === "network_infrastructure") || devices[0];
    const others = devices.filter((d) => d !== gateway);

    const gatewayNode: NodeDatum = {
      id: gateway.ip,
      device: gateway,
      isGateway: true,
      radius: 26,
      strokeColor: "#388bfd",
      fx: cx,
      fy: cy,
    };

    const otherNodes: NodeDatum[] = others.map((d) => ({
      id: d.ip,
      device: d,
      isGateway: false,
      radius: Math.min(Math.max(10 + (d.open_ports?.length || 0), 10), 18),
      strokeColor: RISK_STROKE[d.risk_level || "unknown"] || RISK_STROKE.unknown,
    }));

    const nodes: NodeDatum[] = [gatewayNode, ...otherNodes];

    const links: LinkDatum[] = others.map((d) => ({
      source: gateway.ip,
      target: d.ip,
      color: RISK_STROKE[d.risk_level || "unknown"] || RISK_STROKE.unknown,
    }));

    const simulation = d3
      .forceSimulation<NodeDatum>(nodes)
      .force("link", d3.forceLink<NodeDatum, LinkDatum>(links).id((d) => d.id).distance(110).strength(0.5))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(cx, cy))
      .force("collision", d3.forceCollide<NodeDatum>((d) => d.radius + 14))
      .force("x", d3.forceX(cx).strength(0.04))
      .force("y", d3.forceY(cy).strength(0.04));

    const linkGroup = svg.append("g");
    const linkEls = linkGroup.selectAll("line").data(links).enter().append("line")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 1)
      .attr("stroke-opacity", 0.25)
      .attr("stroke-dasharray", (d) => {
        const target = d.target as NodeDatum;
        return target?.device?.risk_level === "rogue" ? "5,3" : "none";
      });

    const nodeGroup = svg.append("g");
    const nodeEls = nodeGroup.selectAll("g").data(nodes).enter().append("g")
      .style("cursor", "pointer");

    // Outer circle (stroke = risk color, fill = dark bg)
    nodeEls.append("circle")
      .attr("r", (d) => d.radius)
      .attr("fill", "#161b22")
      .attr("stroke", (d) => d.strokeColor)
      .attr("stroke-width", (d) => (d.isGateway ? 2 : 1.5))
      .attr("filter", "url(#shadow)");

    // Type code label inside node
    nodeEls.append("text")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("fill", (d) => d.isGateway ? "#388bfd" : d.strokeColor)
      .attr("font-size", (d) => (d.isGateway ? "9" : "7.5"))
      .attr("font-family", "'JetBrains Mono', 'Fira Code', monospace")
      .attr("font-weight", "600")
      .attr("letter-spacing", "-0.5")
      .text((d) => d.isGateway ? "GW" : TYPE_CODE[d.device.device_type || "unknown"] || "?");

    // IP label below node
    nodeEls.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", (d) => d.radius + 13)
      .attr("fill", "#484f58")
      .attr("font-size", "8.5")
      .attr("font-family", "'JetBrains Mono', monospace")
      .text((d) => d.device.ip);

    const drag = d3.drag<SVGGElement, NodeDatum>()
      .on("start", (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
      .on("end", (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        if (!d.isGateway) { d.fx = null; d.fy = null; }
      });

    nodeEls.call(drag as any);

    nodeEls
      .on("mouseenter", (event, d) => {
        const nodeX = d.x || 0;
        const nodeY = d.y || 0;
        let tx = nodeX + d.radius + 12;
        let ty = nodeY - 10;
        if (tx + 240 > width) tx = nodeX - 260;
        if (ty < 10) ty = 10;
        setTooltip({ x: tx, y: ty, device: d.device });
        d3.select(event.currentTarget).select("circle").attr("stroke-width", d.isGateway ? 3 : 2.5);
      })
      .on("mouseleave", (event, d) => {
        setTooltip(null);
        d3.select(event.currentTarget).select("circle").attr("stroke-width", d.isGateway ? 2 : 1.5);
      })
      .on("click", (_event, d) => {
        setSelectedId((prev) => {
          const next = prev === d.id ? null : d.id;
          onSelectDevice?.(next ? d.device : null);
          return next;
        });
      });

    simulation.on("tick", () => {
      linkEls
        .attr("x1", (d) => (d.source as NodeDatum).x || 0)
        .attr("y1", (d) => (d.source as NodeDatum).y || 0)
        .attr("x2", (d) => (d.target as NodeDatum).x || 0)
        .attr("y2", (d) => (d.target as NodeDatum).y || 0);

      nodeEls.attr("transform", (d) => {
        const bx = Math.max(d.radius + 8, Math.min(width - d.radius - 8, d.x || cx));
        const by = Math.max(d.radius + 8, Math.min(height - d.radius - 22, d.y || cy));
        return `translate(${bx},${by})`;
      });
    });

    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.3, 3]).on("zoom", (event) => {
      nodeGroup.attr("transform", event.transform.toString());
      linkGroup.attr("transform", event.transform.toString());
    });
    svg.call(zoom);

    return () => { simulation.stop(); };
  }, [devices, selectedId]);

  const tooltipRisk = tooltip?.device.risk_level || "unknown";
  const tooltipStroke = RISK_STROKE[tooltipRisk] || RISK_STROKE.unknown;

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden rounded"
      style={{ background: "#0d1117", border: "1px solid var(--border)" }}>
      <svg ref={svgRef} className="w-full h-full" />

      {/* Tooltip */}
      {tooltip && (
        <div className="absolute z-50 pointer-events-none" style={{ left: tooltip.x, top: tooltip.y }}>
          <div className="rounded shadow-2xl" style={{
            background: "var(--bg-1)", border: "1px solid var(--border)",
            padding: "10px 12px", minWidth: 200,
          }}>
            <div className="flex items-center gap-2 mb-2" style={{ paddingBottom: 8, borderBottom: "1px solid var(--border-muted)" }}>
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: tooltipStroke }} />
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                {tooltip.device.ip}
              </span>
            </div>
            {[
              ["hostname", tooltip.device.hostname || "—"],
              ["vendor", tooltip.device.vendor || "Unknown"],
              ["type", tooltip.device.device_type || "unknown"],
              ["os", tooltip.device.os_guess || "Unknown"],
            ].map(([key, val]) => (
              <div key={key} className="flex gap-2 mb-1">
                <span style={{ fontSize: 11, color: "var(--text-muted)", width: 52, flexShrink: 0 }}>{key}</span>
                <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{val}</span>
              </div>
            ))}
            <div className="flex items-center justify-between mt-2 pt-2" style={{ borderTop: "1px solid var(--border-muted)" }}>
              <span className="rounded px-1.5 py-0.5 text-xs font-semibold"
                style={{ color: tooltipStroke, background: tooltipStroke + "18", border: `1px solid ${tooltipStroke}40` }}>
                {tooltipRisk}
              </span>
              <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {tooltip.device.open_ports?.length || 0} ports
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 rounded"
        style={{ background: "rgba(13,17,23,0.92)", border: "1px solid var(--border)", padding: "8px 10px" }}>
        <p style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
          Risk Level
        </p>
        {Object.entries(RISK_STROKE).map(([risk, color]) => (
          <div key={risk} className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
            <span style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "capitalize" }}>{risk}</span>
          </div>
        ))}
      </div>

      {/* Node count badge */}
      <div className="absolute top-3 right-3 rounded px-2.5 py-1"
        style={{ background: "rgba(13,17,23,0.92)", border: "1px solid var(--border)" }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{devices.length} devices</span>
      </div>
    </div>
  );
}
