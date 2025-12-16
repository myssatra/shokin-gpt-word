import React, { useState } from "react";
import { ChatTab } from "./ChatTab";
import { Tab, TabList } from "@fluentui/react-components";
import "./App.css"
import { RewriteTab } from "./RewriteTab";

const App: React.FC = () => {
  const [tab, setTab] = useState<"chat" | "rewrite" | "autocomplete" | "factcheck">("chat");

  return (
    <div className="flex flex-col h-full bg-[#ebf3fc]" style={{ fontFamily: "Segoe UI, sans-serif", fontSize: 13}}>
      <TabList defaultSelectedValue="chat" className="bg-[#cfe4fa]">
          <Tab value="chat" onClick={() => setTab("chat")}>Чат</Tab>
          <Tab value="rewrite" onClick={() => setTab("rewrite")}>Переписать</Tab>
        </TabList>
      {/* <div style={{ display: "flex", borderBottom: "1px solid #ddd" }}>
        <button onClick={() => setTab("chat")}>Чат</button> */}
        {/* <button></button> */}
        {/* <button onClick={() => setTab("rewrite")}>Переписать</button>
        <button onClick={() => setTab("autocomplete")}>Автодополнение</button>
        <button onClick={() => setTab("factcheck")}>Факт‑чекинг</button> */}
      {/* </div> */}
      <div className="p-3 flex-1 overflow-hidden">
        {tab === "chat" && <ChatTab />}
        {tab === "rewrite" && <RewriteTab />}
        {/* tab === "autocomplete" && <AutocompleteTab />}
        {tab === "factcheck" && <FactCheckTab />} */}
      </div>
    </div>
  );
};

export default App;