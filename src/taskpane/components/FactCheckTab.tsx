import React, { useState } from "react";
import { getSelectedText } from "../../wordApi";

const BACKEND_URL = "http://localhost:8080";

interface FactSource {
  title: string;
  url: string;
}

interface Fact {
  id: number;
  quote: string;
  status: "correct" | "incorrect" | "uncertain" | string;
  explanation?: string;
  sources?: FactSource[];
}

export const FactCheckTab: React.FC = () => {
  const [text, setText] = useState("");
  const [facts, setFacts] = useState<Fact[]>([]);
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);

  const loadSelection = async () => {
    const t = await getSelectedText();
    setText(t);
  };

  const runFactCheck = async () => {
    if (!text.trim()) {
      alert("Введите или выделите текст для проверки.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/fact-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "demo-user",
          text,
          maxFacts: 20
        })
      });
      if (!res.ok) {
        throw new Error(`Ошибка backend: ${res.status}`);
      }
      const data = await res.json();
      setFacts(data.facts || []);
      setSummary(data.summary || "");
    } catch (e) {
      console.error(e);
      alert("Ошибка при запросе к LLM (факт-чекинг).");
    } finally {
      setLoading(false);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "correct":
        return "green";
      case "incorrect":
        return "red";
      case "uncertain":
        return "orange";
      default:
        return "gray";
    }
  };

  return (
    <div>
      <button onClick={loadSelection}>Загрузить выделенный текст</button>
      <div style={{ marginTop: 8 }}>
        <label>Текст для проверки фактов:</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          style={{ width: "100%" }}
        />
      </div>
      <button onClick={runFactCheck} disabled={loading}>
        {loading ? "Проверяю..." : "Запустить факт‑чекинг"}
      </button>
      {summary && (
        <div style={{ marginTop: 8 }}>
          <b>Итог проверки:</b> {summary}
        </div>
      )}
      {facts.length > 0 && (
        <div style={{ marginTop: 8, maxHeight: 250, overflowY: "auto" }}>
          <b>Обнаруженные факты:</b>
          {facts.map((f) => (
            <div key={f.id} style={{ borderTop: "1px solid #ddd", paddingTop: 4, marginTop: 4 }}>
              <div>
                <b>Цитата:</b> {f.quote}
              </div>
              <div>
                <b style={{ color: statusColor(f.status) }}>Статус: {f.status}</b>
              </div>
              {f.explanation && (
                <div>
                  <b>Пояснение:</b> {f.explanation}
                </div>
              )}
              {f.sources && f.sources.length > 0 && (
                <div>
                  <b>Источники (по версии агента):</b>
                  <ul>
                    {f.sources.map((s, idx) => (
                      <li key={idx}>
                        <a href={s.url} target="_blank" rel="noreferrer">
                          {s.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};