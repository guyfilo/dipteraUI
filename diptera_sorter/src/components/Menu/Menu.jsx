import React, {useContext} from "react";
import {DataContext} from "../../communication/DataContext.jsx";
import "./style.css";
import { MenuOption } from "../MenuOption";

export const Menu = ({ className, divClassName, selected, setSelected }) => {
    const select = setSelected;
    const {isSudoMode} = useContext(DataContext);
    const sudoMode = isSudoMode();

    return (
        <div className={`menu ${className}`}>
            <div className="group">
                <div className="menu-contener">
                    <div className="rectangle" />
                    <MenuOption
                        text="Home"
                        style={{ top: "10%" }}
                        onClick={() => select("Home")}
                        className={selected === "Home" ? "menu-option-selected" : ""}
                    />
                    <div className={"header-menu-option"} style={{ top: "20%" }}>
                        Dashboards
                    </div>

                    <MenuOption
                        text="Sessions"
                        style={{ top: "30%", left: "25%" }}
                        onClick={() => select("Sessions")}
                        className={selected === "Sessions" ? "menu-option-selected" : ""}
                    />
                    <MenuOption
                        text="Machines"
                        style={{ top: "40%", left: "25%" }}
                        onClick={() => select("Machines")}
                        className={selected === "Machines" ? "menu-option-selected" : ""}
                    />
                    <MenuOption
                        text="Scanner"
                        style={{ top: "50%" , left: "25%"}}
                        onClick={() => select("Scanner")}
                        className={selected === "Scanner" ? "menu-option-selected" : ""}
                    />
                    <MenuOption
                        text="Tagger"
                        style={{ top: "60%" }}
                        onClick={() => select("Tagger")}
                        className={selected === "Tagger" ? "menu-option-selected" : ""}
                    />
                    <MenuOption
                        text="Reports"
                        style={{ top: "70%" }}
                        onClick={() => select("Reports")}
                        className={selected === "Reports" ? "menu-option-selected" : ""}
                    />
                </div>
            </div>

            <div className={`overlap-wrapper${sudoMode ? " with-image-browser" : ""}`}>
                <div className="overlap">
                    <MenuOption
                        text="Master Mode"
                        style={{ top: "3vh" }}
                        onClick={() => select("Master Mode")}
                        className={selected === "Master Mode" ? "menu-option-selected" : ""}
                    />
                    {sudoMode && <MenuOption text="Image Browser" style={{top: "7vh"}}
                        onClick={() => select("Image Browser")}
                        className={selected === "Image Browser" ? "menu-option-selected" : ""}/>}
                </div>
            </div>
        </div>
    );
};
