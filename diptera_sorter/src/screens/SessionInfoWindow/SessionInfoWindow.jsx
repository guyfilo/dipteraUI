import SessionViewSwitch from "../../components/SessionNotebook/SessionViewSwitch.jsx";
import SessionNotebook from "../../components/SessionNotebook/SessionNotebook.jsx";
import React, {useContext, useEffect, useRef, useState} from "react";
import {EndSession} from "../../components/EndSession/EndSession.jsx";
import HandleStop from "../../components/HandleStop/HandleStop.jsx";
import {InfoContainer} from "../../components/InfoContainer/InfoContainer.jsx";
import {ChooseTitle} from "../../components/ChooseTitle/ChooseTitle.jsx";
import "./style.css"
import {SessionInfoTable} from "../../components/SessionInfoTable/SessionInfoTable.jsx";
import {AreaHistogram} from "../../components/AreaHistogram/AreaHistogram.jsx";
import LivePieChart from "../../components/PieChart/LivePieChart.jsx";

import {SelectedMachinesContext} from "../../components/SelectedMachinesContext/SelectedMachinesContext.jsx";

export const SessionInfoWindow = ({data, sessions, initialSessionId}) => {
    const {selectSession, removeAll, stopSessionRequest, stopRequest, setStopRequest} = useContext(SelectedMachinesContext);
    const [detailView, setDetailView] = useState("charts");
    const detailRef = useRef(null);
    const [chartHeight, setChartHeight] = useState(300);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setChartHeight(Math.max(60, Math.floor(entry.contentRect.height - 60))));
        if (detailRef.current) observer.observe(detailRef.current);
        return () => observer.disconnect();
    }, []);
    const [sessionId, setSessionId] = useState(initialSessionId);
    const selected = sessions[sessionId] ?? Object.values(sessions)[0];

    useEffect(() => {
        if (selected) {
            setSessionId(selected.session_id);
            removeAll(); // clear previous selections
            selectSession(selected.session_id, true); // select only this session
        }
    }, [selected.session_id]);
    const machines_data = Object.fromEntries(
        Object.entries(data).filter(
            ([machineId]) => selected.machine_ids.includes(machineId)
        )
    );
    const totalSuccess = Object.values(machines_data)
        .map(machine => machine.success_counter || 0)
        .reduce((a, b) => a + b, 0);

    const totalTarget1 = Object.values(machines_data)
        .map(machine => machine.target1_counter || 0)
        .reduce((a, b) => a + b, 0);

    const totalTarget2 = Object.values(machines_data)
        .map(machine => machine.target2_counter || 0)
        .reduce((a, b) => a + b, 0);

    const totalJunk = Object.values(machines_data)
        .reduce((total, machine) => total + (machine.junk_counter || 0), 0);
    const totalRecycle = Object.values(machines_data)
        .reduce((total, machine) => total + (machine.recycle_counter || 0), 0);

    const totalTarget1Interval = Object.values(machines_data)
        .map(machine => machine.target1_interval_counter || 0)
        .reduce((a, b) => a + b, 0);

    const totalTarget2Interval = Object.values(machines_data)
        .map(machine => machine.target2_interval_counter || 0)
        .reduce((a, b) => a + b, 0);


    const totalLarvae = Object.values(machines_data)
        .map(machine => machine.larvae_counter || 0)
        .reduce((a, b) => a + b, 0);

    const getCombinedData = (element) => {
        return Object.values(machines_data).reduce((acc, machine) => {
            const cases = machine[element] || {};
            for (const [key, val] of Object.entries(cases)) {
                acc[key] = (acc[key] || 0) + val;
            }
            return acc;
        }, {});
    }

    const combinedData = {
        loop_case: getCombinedData("loop_case"),
        sex_classifications: getCombinedData("sex_classifications"),
        fl_classifications: getCombinedData("fl_classifications"),
    }


    const totalLoopCases = Object.values(machines_data).reduce((acc, machine) => {
        const cases = machine.loop_case || {};
        for (const [key, val] of Object.entries(cases)) {
            acc[key] = (acc[key] || 0) + val;
        }
        return acc;
    }, {});

    const allLarvaAreas = Object.values(machines_data)
        .flatMap(machine => machine.larva_area || []);

    const stoppingMachine = selected.machine_ids.find(id => stopRequest.includes(id));

    return <div className="session-info-window">
        {stopSessionRequest.includes(selected.session_id) ? (
            <EndSession key={selected.session_id} session={selected} presentation="dialog"/>
        ) : stoppingMachine ? (
            <HandleStop key={stoppingMachine} machine_id={stoppingMachine}
                        setStopRequest={setStopRequest} presentation="dialog"/>
        ) : null}
        <div className="choose-session">
            <ChooseTitle selected={selected} setSelected={item => setSessionId(item.session_id)}
                         options={Object.values(sessions)}></ChooseTitle>
        </div>
        <div className="larva-counter">
            <div className="larva-counter-title">Larvae</div>
            <div className="larva-count">{totalLarvae}</div>
        </div>
        <div className="target-counters session-primary-counters">
            <div className="larva-counter target-count">
                <div className="larva-counter-title">Target1</div>
                <div>{totalTarget1}</div>
                <span style={{fontSize: "18px"}}>
                    {totalTarget1Interval}
                    <img src="outBottle.svg" alt="" style={{width: "14px", marginLeft: "3px"}}/>
                </span>
            </div>
            <div className="larva-counter target-count">
                <div className="larva-counter-title">Target2</div>
                <div>{totalTarget2}</div>
                <span style={{fontSize: "18px"}}>
                    {totalTarget2Interval}
                    <img src="outBottle.svg" alt="" style={{width: "14px", marginLeft: "3px"}}/>
                </span>
            </div>
        </div>

        <div className="target-counters session-secondary-counters">
            {[['Junk', totalJunk], ['Recycle', totalRecycle]].map(([label, count]) => <div className="larva-counter target-count" key={label}>
                <div className="larva-counter-title">{label}</div>
                <div aria-label={`${label} count`}>{count}</div>
            </div>)}
        </div>

        <div className="session-live-table">
            <SessionInfoTable session_data={selected} machines_data={machines_data}></SessionInfoTable>
        </div>
        <div className="session-second-row" data-view={detailView} ref={detailRef}>
            <div className="session-detail-toolbar">
                <SessionViewSwitch mode={detailView} onChange={setDetailView}
                                   options={['charts', 'notebook']} label="Session detail view"/>
            </div>
            {detailView === "charts" ? <div className="session-detail-charts">
                <div className="session-pie">
                    <InfoContainer info="Loops Pie" title="Loops Pie">
                        <LivePieChart width="100%" height={chartHeight} selected={combinedData}/>
                    </InfoContainer>
                </div>
                <div className="larva-area-histogram-container">
                    <InfoContainer info="Larva Area Histogram" title="Larva Area Histogram">
                        <AreaHistogram className="area-histogram" height={chartHeight} values={allLarvaAreas} bounds={Object.entries(machines_data).map(([machineId, machine]) => ({...machine.area_bounds, label: machineId}))}/>
                    </InfoContainer>
                </div>
            </div> : <div className="session-detail-notebook">
                <SessionNotebook key={selected.session_id} sessionId={selected.session_id} machineIds={selected.machine_ids}/>
            </div>}
        </div>
    </div>
}
