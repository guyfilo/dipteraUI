import {DashboardLink} from "../../components/DashboardLink/DashboardLink.jsx";
import PressureGauge, {pressureGaugeTitle} from '../../components/Gauge/PressureGauge.jsx';
import React, {useContext, useEffect, useState} from "react";
import {ChooseTitle} from "../../components/ChooseTitle/ChooseTitle.jsx";
import "./style.css";
import {DataContext} from "../../communication/DataContext.jsx";
import {MachineError} from "../../components/MachineError/MachineError.jsx";
import StatusIcon from "../../components/StatusIcon/StatusIcon.jsx";
import {InputBottle} from "../../components/InputBottle/InputBottle.jsx";
import {OutputBottles} from "../../components/OutputBottle/OutputBottle.jsx";
import WarningIcon from "../../components/WarningsIcon/WarningIcon.jsx";
import LivePieChart from "../../components/PieChart/LivePieChart.jsx";
import {InfoContainer} from "../../components/InfoContainer/InfoContainer.jsx";
import {AreaHistogram} from "../../components/AreaHistogram/AreaHistogram.jsx";
import {Gauge} from "../../components/Gauge/Gauge.jsx";
import HandleStop from "../../components/HandleStop/HandleStop.jsx";
import {SelectedMachinesContext} from "../../components/SelectedMachinesContext/SelectedMachinesContext.jsx";

import {runningTimeAt} from "./runningTime.js";

const formatTime = (seconds) => {
    if (!seconds && seconds !== 0) return "--:--:--";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return [hrs, mins, secs]
        .map(v => v.toString().padStart(2, '0'))
        .join(':');
};

export const MachinesInfoWindow = ({machines_data, sessions, initialMachineId}) => {
    const {restart_machines, removeMachine} = useContext(DataContext);
    const {selectOnlyMachine, stopRequest, setStopRequest} = useContext(SelectedMachinesContext);
    const [selectedId, setSelectedId] = useState(initialMachineId);
    // Keep only the selection in state so error updates and removals are reflected immediately.
    const options = Object.values(machines_data).filter(item => item?.session_id);
    const machine = options.find(item => item.machine_id === selectedId) ?? options[0];
    const machineId = machine?.machine_id;
    useEffect(() => {
        if (machineId) {
            setSelectedId(machineId);
            selectOnlyMachine(machineId);
        }
    }, [machineId]);

    const [now, setNow] = useState(Date.now);
    const displayTime = runningTimeAt(machine, now);
    let inSession = machine?.session_id && Object.keys(sessions).includes(machine.session_id);

    // Recalculate from the sample, so remounts and throttled tabs retain elapsed time.
    useEffect(() => {
        setNow(Date.now());
        if (machine?.machine_state !== "Running") return;
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [machine?.machine_id, machine?.machine_state, machine?.running_time_updated_at]);


    if (!machine) return <p>No machines in active sessions.</p>;

    return (
        <div className="machinesInfoWindow">
            {stopRequest.includes(machine.machine_id) && (
                <HandleStop key={machine.machine_id} machine_id={machine.machine_id}
                            setStopRequest={setStopRequest} presentation="dialog"/>
            )}
            <div className="choose-machine">
                <ChooseTitle selected={{machine_id: machineId, machine_title: `Machine ${machineId}`}} setSelected={item => setSelectedId(item.machine_id)}
                             options={options} title_key={"machine_title"}></ChooseTitle>
            </div>
            <div className="machine-session-title">
                {inSession && <DashboardLink sessionId={machine.session_id}>
                    {sessions[machine.session_id].session_title}
                </DashboardLink>}
            </div>
            {machine.error && <MachineError key={machineId} error={machine.error} once
                onRestart={() => restart_machines([machineId])}
                onRemove={() => removeMachine(machine.session_id, machineId)}/>}
            <div className="machine-table-container">
                <table className="machine-info-table">
                    <tbody>
                    <tr style={{height: "201px"}}>
                        <td colSpan={3} style={{width: "560px"}}>
                            <div className="machine-summary-grid">
                                <div className="machine-summary-card">
                                    <p className="cell-header-machine">Larvae</p>
                                    <p className="larva-count-text">{machine?.larvae_counter}</p>
                                </div>
                                <div className="machine-summary-card machine-summary-status">
                                    <p className="cell-header-machine">Status</p>
                                    <StatusIcon status={machine.machine_state} error={machine.error} width={48} height={48}/>
                                </div>
                                <div className="machine-summary-card machine-summary-runtime">
                                    <p className="cell-header-machine">Run Time</p>
                                    <p className="machine-runtime-value">{formatTime(displayTime)}</p>
                                </div>
                                {[1, 2].map(target => <div className="machine-summary-card machine-target-counter" key={target}>
                                    <p className="cell-header-machine">Target{target}</p>
                                    <p className="larva-target-count-text">{machine?.[`target${target}_counter`]}</p>
                                    <span style={{fontSize: "18px"}}>
                                        {machine?.[`target${target}_interval_counter`]}
                                        <img src="outBottle.svg" alt="" style={{width: "14px", marginLeft: "3px"}}/>
                                    </span>
                                </div>)}
                                {[['Junk', machine?.junk_counter ?? 0], ['Recycle', machine?.recycle_counter ?? 0]].map(([label, count]) => <div className="machine-summary-card machine-target-counter" key={label}>
                                    <p className="cell-header-machine">{label}</p>
                                    <p className="larva-target-count-text" aria-label={`${label} count`}>{count}</p>
                                </div>)}
                            </div>
                        </td>
                        <td className="">
                            <div className="td-container machine-input-bottle">

                                <p className="cell-header-machine">Input Bottles</p>
                                <InputBottle
                                    className="machine-input-bottles-widget"
                                    cleanBottleFull={machine.water_bottle_state}
                                    larvaeBottleFull={machine.larvae_bottle_state}
                                    height={100}
                                    width={70}
                                ></InputBottle>
                            </div>

                        </td>
                        <td className="">
                            <div className="td-container machine-output-bottle">

                                <p className="cell-header-machine">Output Bottles</p>

                                <OutputBottles
                                    className="machine-output-bottles-widget"
                                    target1={inSession ? sessions[machine.session_id]?.target1 : []}
                                    target2={inSession ? sessions[machine.session_id]?.target2 : []}
                                    collectTarget1={machine.collect_target1}
                                    collectTarget2={machine.collect_target2}
                                    width={"60px"}
                                    machineData={machine}
                                ></OutputBottles>
                            </div>
                        </td>
                        <td rowSpan={2} style={{width: "290px"}}>
                            <div className=" td-container machine-dashboard-gauge">
                                <InfoContainer info={"pressure inside the tankers"} title={pressureGaugeTitle(machine?.pressure)}>
                                    <PressureGauge style={{width: "220px", maxWidth: "100%"}} pressure={machine?.pressure}/>
                                </InfoContainer>
                                <InfoContainer info={"sorts per minute"} title={"Sorting Rate"}>
                                    <Gauge style={{width: "220px", maxWidth: "100%"}}
                                           val={machine?.sorting_rate?.value}
                                           warning={machine?.sorting_rate?.warning}
                                           subArcs={[{limit: 10}, {limit: 30}, {limit: 50}, {limit: 70}]}
                                           maxValue={70}
                                           ticks={[{value: 10}, {value: 30}, {value: 50}]}
                                    ></Gauge>
                                </InfoContainer>
                                <InfoContainer info={"time the system wait for new larva"} title={"Waiting Time"}>
                                    <Gauge style={{width: "220px", maxWidth: "100%"}}
                                           val={machine?.waiting_time?.value}
                                           warning={machine?.waiting_time?.warning}

                                           subArcs={[{limit: 0.2}, {limit: 0.8}, {limit: 1.5}]} maxValue={2}
                                           ticks={[{value: 0.2}, {value: 0.8}, {value: 1}]}
                                    ></Gauge>
                                </InfoContainer>
                            </div>
                        </td>
                    </tr>

                    <tr style={{height: "480px"}}>
                        <td className="machine-pie" colSpan={3}>
                            <div className="td-container machine-pie" style={{width: "450px"}}>

                                <InfoContainer info={"Loops Pie"} title={"Loops Pie"}>
                                    <LivePieChart
                                        width={400}
                                        height={300}
                                        selected={machine}
                                    />
                                </InfoContainer>
                            </div>
                        </td>
                        <td className="machine-histogram" colSpan={2} style={{left: "-100px"}}>
                            <div className="td-container machine-histogram" style={{width: "630px"}}>

                                <InfoContainer info={"Histogram"} title={"Histogram"}>
                                    <AreaHistogram width="100%" height="100%" values={machine.larva_area} bounds={[machine.area_bounds]}></AreaHistogram>
                                </InfoContainer>
                            </div>
                        </td>
                    </tr>
                    {/*<tr>*/}
                    {/*    <td colSpan={4}>*/}
                    {/*        <div className="machine-dashboard">*/}
                    {/*            <div className="machine-dashboard-gauge">*/}
                    {/*                <InfoContainer info={"pressure inside the tankers"} title={"Pressure"}>*/}
                    {/*                    <Gauge style={{width: "250px", height: "250px"}} val={machine?.pressure?.value}*/}
                    {/*                           subArcs={[{limit: 30}, {limit: 40}, {limit: 50}]}*/}
                    {/*                           warning={machine?.pressure?.warning}*/}

                    {/*                           ticks={[{value: 30}, {value: 40}, {value: 50}]}*/}
                    {/*                           maxValue={60}*/}
                    {/*                    ></Gauge>*/}
                    {/*                </InfoContainer>*/}
                    {/*            </div>*/}
                    {/*            <div className="machine-dashboard-gauge">*/}
                    {/*                <InfoContainer info={"sorts per minute"} title={"Sorting Rate"}>*/}
                    {/*                    <Gauge style={{width: "250px", height: "250px"}}*/}
                    {/*                           val={machine?.sorting_rate?.value}*/}
                    {/*                           warning={machine?.sorting_rate?.warning}*/}
                    {/*                           subArcs={[{limit: 10}, {limit: 30}, {limit: 50}, {limit: 70}]}*/}
                    {/*                           maxValue={70}*/}
                    {/*                           ticks={[{value: 10}, {value: 30}, {value: 50}]}*/}
                    {/*                    ></Gauge>*/}
                    {/*                </InfoContainer>*/}
                    {/*            </div>*/}
                    {/*            <div className="machine-dashboard-gauge">*/}

                    {/*            </div>*/}
                    {/*        </div>*/}
                    {/*    </td>*/}
                    {/*</tr>*/}
                    </tbody>
                </table>
            </div>


        </div>
    )
}
