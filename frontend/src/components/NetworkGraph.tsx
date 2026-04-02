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
  color: string;
  glowColor: string;
}

interface LinkDatum {
  source: string | NodeDatum;
  target: string | NodeDatum;
  color: string;
}

const RISK_COLORS: Record<string, string> = {
  trusted: "#22c55e",
  unverified: "#f59e0b",
  suspicious: "#f97316",
  rogue: "#ef4444",
  unknown: "#6b7280",
};

const RISK_GLOW: Record<string, string> = {
  trusted: "rgba(34,197,94,0.6)",
  unverified: "rgba(245,158,11,0.6)",
  suspicious: "rgba(249,115,22,0.7)",
  rogue: "rgba(239,68,68,0.8)",
  unknown: "rgba(107,114,128,0.4)",
};

const DEVICE_ICONS: Record<string, string> = {
  workstation: "💻",
  server: "🖥",
  printer: "🖨",
  ip_camera: "📷",
  voip: "📞",
  iot: "🔌",
  mobile: "📱",
  network_infrastructure: "🔀",
  unknown: "❓",
};

export default function NetworkGraph({ devices, onSelectDevice }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    device: Device;
  } | null>(null);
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

    // Defs: filters
    const defs = svg.append("defs");

    const glowIds: Record<string, string> = {};
    const riskLevels = ["trusted", "unverified", "suspicious", "rogue", "unknown", "gateway"];
    riskLevels.forEach((level) => {
      const id = `glow-${level}`;
      glowIds[level] = id;
      const filter = defs.append("filter").attr("id", id).attr("x", "-50%").attr("y", "-50%").attr("width", "200%").attr("height", "200%");
      filter.append("feGaussianBlur").attr("stdDeviation", level === "rogue" ? "6" : "4").attr("result", "coloredBlur");
      const feMerge = filter.append("feMerge");
      feMerge.append("feMergeNode").attr("in", "coloredBlur");
      feMerge.append("feMergeNode").attr("in", "SourceGraphic");
    });

    // Background
    svg.append("rect").attr("width", width).attr("height", height).attr("fill", "#0a0e1a");

    // Grid pattern
    const gridPattern = defs.append("pattern").attr("id", "grid").attr("width", 40).attr("height", 40).attr("patternUnits", "userSpaceOnUse");
    gridPattern.append("path").attr("d", "M 40 0 L 0 0 0 40").attr("fill", "none").attr("stroke", "#1e2a3a").attr("stroke-width", "0.5");
    svg.append("rect").attr("width", width).attr("height", height).attr("fill", "url(#grid)");

    // Build nodes
    const gateway = devices.find((d) => d.device_type === "network_infrastructure") || devices[0];
    const others = devices.filter((d) => d !== gateway);

    const gatewayNode: NodeDatum = {
      id: gateway.ip,
      device: gateway,
      isGateway: true,
      radius: 28,
      color: "#3b82f6",
      glowColor: "rgba(59,130,246,0.8)",
      fx: cx,
      fy: cy,
    };

    const otherNodes: NodeDatum[] = others.map((d) => {
      const risk = d.risk_level || "unknown";
      const portCount = d.open_ports?.length || 0;
      const radius = Math.min(Math.max(8 + portCount * 1.2, 8), 20);
      return {
        id: d.ip,
        device: d,
        isGateway: false,
        radius,
        color: RISK_COLORS[risk] || RISK_COLORS.unknown,
        glowColor: RISK_GLOW[risk] || RISK_GLOW.unknown,
      };
    });

    const nodes: NodeDatum[] = [gatewayNode, ...otherNodes];

    const links: LinkDatum[] = others.map((d) => ({
      source: gateway.ip,
      target: d.ip,
      color: RISK_COLORS[d.risk_level || "unknown"] || RISK_COLORS.unknown,
    }));

    // Simulation
    const simulation = d3
      .forceSimulation<NodeDatum>(nodes)
      .force(
        "link",
        d3
          .forceLink<NodeDatum, LinkDatum>(links)
          .id((d) => d.id)
          .distance(120)
          .strength(0.4)
      )
      .force("charge", d3.forceManyBody().strength(-220))
      .force("center", d3.forceCenter(cx, cy))
      .force("collision", d3.forceCollide<NodeDatum>((d) => d.radius + 12))
      .force("x", d3.forceX(cx).strength(0.04))
      .force("y", d3.forceY(cy).strength(0.04));

    // Links layer
    const linkGroup = svg.append("g").attr("class", "links");
    const linkEls = linkGroup
      .selectAll("line")
      .data(links)
      .enter()
      .append("line")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 1.5)
      .attr("stroke-opacity", 0.4)
      .attr("stroke-dasharray", (d) => {
        const target = d.target as NodeDatum;
        const risk = target?.device?.risk_level;
        return risk === "rogue" ? "6,3" : "none";
      });

    // Node groups
    const nodeGroup = svg.append("g").attr("class", "nodes");
    const nodeEls = nodeGroup
      .selectAll("g")
      .data(nodes)
      .enter()
      .append("g")
      .attr("class", "node")
      .style("cursor", "pointer");

    // Rogue pulse rings
    nodeEls
      .filter((d) => d.device.risk_level === "rogue")
      .append("circle")
      .attr("r", (d) => d.radius + 8)
      .attr("fill", "none")
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.6)
      .attr("class", "pulse-ring");

    // Node circles
    nodeEls
      .append("circle")
      .attr("r", (d) => d.radius)
      .attr("fill", (d) => d.color + "22")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", (d) => (d.isGateway ? 3 : 2))
      .attr("filter", (d) => {
        if (d.isGateway) return `url(#glow-gateway)`;
        return `url(#glow-${d.device.risk_level || "unknown"})`;
      });

    // Inner circle fill
    nodeEls
      .append("circle")
      .attr("r", (d) => d.radius - 3)
      .attr("fill", (d) => d.color + "18");

    // Icon text
    nodeEls
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("font-size", (d) => (d.isGateway ? "14" : "10"))
      .attr("dy", "-2")
      .text((d) => (d.isGateway ? "🔀" : DEVICE_ICONS[d.device.device_type || "unknown"] || "❓"));

    // IP label
    nodeEls
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", (d) => d.radius + 14)
      .attr("fill", "#94a3b8")
      .attr("font-size", "9")
      .attr("font-family", "monospace")
      .text((d) => d.device.ip);

    // Drag behavior
    const drag = d3
      .drag<SVGGElement, NodeDatum>()
      .on("start", (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        if (!d.isGateway) {
          d.fx = null;
          d.fy = null;
        }
      });

    nodeEls.call(drag as any);

    // Interaction
    nodeEls
      .on("mouseenter", (event, d) => {
        const rect = container.getBoundingClientRect();
        const nodeX = (d.x || 0);
        const nodeY = (d.y || 0);
        let tx = nodeX + 20;
        let ty = nodeY - 10;
        if (tx + 240 > width) tx = nodeX - 260;
        if (ty < 0) ty = 10;
        setTooltip({ x: tx, y: ty, device: d.device });

        d3.select(event.currentTarget)
          .select("circle:first-of-type")
          .transition()
          .duration(150)
          .attr("r", d.radius * 1.3);
      })
      .on("mouseleave", (event, d) => {
        setTooltip(null);
        d3.select(event.currentTarget)
          .select("circle:first-of-type")
          .transition()
          .duration(150)
          .attr("r", d.radius);
      })
      .on("click", (_event, d) => {
        setSelectedId((prev) => {
          const next = prev === d.id ? null : d.id;
          onSelectDevice?.(next ? d.device : null);
          return next;
        });
      });

    // Selected highlight
    nodeEls.filter((d) => d.id === selectedId).select("circle").attr("stroke-width", 4);

    // Tick
    simulation.on("tick", () => {
      linkEls
        .attr("x1", (d) => (d.source as NodeDatum).x || 0)
        .attr("y1", (d) => (d.source as NodeDatum).y || 0)
        .attr("x2", (d) => (d.target as NodeDatum).x || 0)
        .attr("y2", (d) => (d.target as NodeDatum).y || 0);

      nodeEls.attr("transform", (d) => {
        const bx = Math.max(d.radius + 5, Math.min(width - d.radius - 5, d.x || cx));
        const by = Math.max(d.radius + 5, Math.min(height - d.radius - 20, d.y || cy));
        return `translate(${bx},${by})`;
      });
    });

    // Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.3, 3]).on("zoom", (event) => {
      nodeGroup.attr("transform", event.transform.toString());
      linkGroup.attr("transform", event.transform.toString());
    });
    svg.call(zoom);

    return () => {
      simulation.stop();
    };
  }, [devices, selectedId]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#0a0e1a] rounded-xl overflow-hidden border border-[#1e2a3a]">
      <svg ref={svgRef} className="w-full h-full" />

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="bg-[#111827] border border-[#374151] rounded-lg p-3 shadow-2xl min-w-[220px]">
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: RISK_COLORS[tooltip.device.risk_level || "unknown"] }}
              />
              <span className="text-white font-semibold text-sm font-mono">{tooltip.device.ip}</span>
            </div>
            {tooltip.device.hostname && (
              <p className="text-[#94a3b8] text-xs mb-1">
                <span className="text-[#64748b]">host: </span>{tooltip.device.hostname}
              </p>
            )}
            <p className="text-[#94a3b8] text-xs mb-1">
              <span className="text-[#64748b]">vendor: </span>{tooltip.device.vendor || "Unknown"}
            </p>
            <p className="text-[#94a3b8] text-xs mb-1">
              <span className="text-[#64748b]">type: </span>{tooltip.device.device_type || "unknown"}
            </p>
            <p className="text-[#94a3b8] text-xs mb-1">
              <span className="text-[#64748b]">OS: </span>{tooltip.device.os_guess || "Unknown"}
            </p>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#374151]">
              <span
                className="text-xs font-bold uppercase px-2 py-0.5 rounded"
                style={{
                  color: RISK_COLORS[tooltip.device.risk_level || "unknown"],
                  backgroundColor: RISK_COLORS[tooltip.device.risk_level || "unknown"] + "22",
                }}
              >
                {tooltip.device.risk_level || "unknown"}
              </span>
              <span className="text-[#64748b] text-xs">
                {tooltip.device.open_ports?.length || 0} ports
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-[#111827]/90 border border-[#1e2a3a] rounded-lg p-3">
        <p className="text-[#64748b] text-xs font-semibold uppercase tracking-wider mb-2">Risk Level</p>
        <div className="space-y-1.5">
          {Object.entries(RISK_COLORS).map(([risk, color]) => (
            <div key={risk} className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
              <span className="text-[#94a3b8] text-xs capitalize">{risk}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Node count */}
      <div className="absolute top-3 right-3 bg-[#111827]/90 border border-[#1e2a3a] rounded-lg px-3 py-1.5">
        <span className="text-[#64748b] text-xs">{devices.length} devices</span>
      </div>

      {/* Rogue pulse CSS */}
      <style>{`
        @keyframes pulse-ring {
          0% { transform: scale(1); opacity: 0.7; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        .pulse-ring {
          animation: pulse-ring 1.8s ease-out infinite;
          transform-origin: center;
        }
      `}</style>
    </div>
  );
}
