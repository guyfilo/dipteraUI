import React from "react";
import Plot from "react-plotly.js";
import {areaBoundaryMarkers, areaSizeSummary, isHighSizeRate} from "./areaBounds.js";
import "./style.css";

const percent = value => value === null ? "—" : `${value.toFixed(1)}%`;

const SizeChip = ({label, value, limit}) => (
    <div className={`area-size-chip ${isHighSizeRate(value) ? "area-size-chip-high" : ""}`}>
        <span className="area-size-chip-label">{label}</span>
        <span className="area-size-chip-limit">{limit ?? "no limit"}</span>
        <strong>{percent(value)}</strong>
    </div>
);

export const AreaHistogram = ({className, width, height = 340, values, bounds = [], sampleGroups}) => {
    const samples = (Array.isArray(values) ? values : []).filter(Number.isFinite);
    const markers = areaBoundaryMarkers(bounds);
    // Session summaries use each machine's samples and its own effective limits.
    const groups = sampleGroups || [{values: samples, bound: bounds[0]}];
    const total = groups.reduce((sum, group) => sum + areaSizeSummary(group.values, group.bound).total, 0);
    return (
        <div className={`area-histogram-widget ${className || ""}`} style={{width: width || "100%", height}}>
            <div className="area-histogram-plot">
                <Plot
                    style={{width: "100%", height: "100%"}}
                    useResizeHandler
                    config={{responsive: true, displayModeBar: false}}
                    data={[{
                        x: samples, type: "histogram", histnorm: "probability", nbinsx: 28,
                        marker: {color: "#b5b5b5", line: {color: "#fefefe", width: 1}},
                        hovertemplate: "Area: %{x:.2f} mm²<br>Share: %{y:.1%}<extra></extra>",
                    }]}
                    layout={{
                        autosize: true,
                        margin: {l: 40, r: 12, t: markers.length ? 22 : 8, b: 36},
                        paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
                        font: {family: "Assistant, Helvetica, sans-serif", color: "#707070", size: 11},
                        bargap: 0.06,
                        xaxis: {title: {text: "Larva area (mm²)", standoff: 6}, showgrid: false, zeroline: false,
                            linecolor: "#d9d9d9"},
                        yaxis: {tickformat: ".0%", rangemode: "tozero", gridcolor: "#efefef", zeroline: false},
                        shapes: markers.map(({value}) => ({
                            type: "line", x0: value, x1: value, y0: 0, y1: 1, yref: "paper",
                            line: {color: "#30363b", width: 1, dash: "dash"},
                        })),
                        annotations: [
                            ...markers.map(({value, text}, index) => ({
                                x: value, y: 1, xref: "x", yref: "paper", text,
                                showarrow: false, yanchor: "bottom", xanchor: index % 2 ? "right" : "left",
                                font: {size: 11, color: "#30363b"},
                            })),
                            ...(!samples.length ? [{text: "Waiting for area measurements", x: 0.5, y: 0.5,
                                xref: "paper", yref: "paper", showarrow: false}] : []),
                        ],
                    }}
                />
            </div>
            <div className="area-size-summaries">
                {groups.map((group, index) => {
                    const summary = areaSizeSummary(group.values, group.bound);
                    const min = Number.isFinite(group.bound?.min) ? `< ${group.bound.min} mm²` : null;
                    const max = Number.isFinite(group.bound?.max) ? `> ${group.bound.max} mm²` : null;
                    return <div className={`area-size-row ${group.label ? "area-size-row-labelled" : ""}`}
                                key={group.label || index}>
                        {group.label && <div className="area-size-machine">{group.label}</div>}
                        <SizeChip label="Too small" value={summary.small} limit={min}/>
                        <SizeChip label="Too big" value={summary.big} limit={max}/>
                    </div>;
                })}
            </div>
            <div className="area-size-caption">{total} recent measurements · orange when above 10%</div>
        </div>
    );
};
