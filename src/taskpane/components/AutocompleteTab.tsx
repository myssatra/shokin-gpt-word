import React, { useState } from "react";
import { getLastParagraphBeforeCursor, insertTextAtCursor } from "../../wordApi";

const BACKEND_URL = "http://localhost:8080";

export const AutocompleteTab: React.FC = () => {
  const [contextPreview, setContextPreview] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchSuggestion = async () => {
    setLoading(true);
    try {
      const context = await getLastParagraphBeforeCursor();
      setContextPreview(context);
      const res = await fetch(`${BACKEND_URL}/autocomplete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "demo-user",
          context,
          maxTokens: 64,
          temperature: 0.3
        })
      });
      if (!res.ok) {
        throw new Error(`Ошибка backend: ${res.status}`);
      }
      const data = await res.json();
      setSuggestion(data.suggestion);
    } catch (e) {
      console.error(e);
      alert("Ошибка при запросе к LLM (автодополнение).");
    } finally {
      setLoading(false);
    }
  };

  const applySuggestion = async () => {
    if (!suggestion) return;
    await insertTextAtCursor(suggestion);
  };

  return (
    <div>
      <button onClick={fetchSuggestion} disabled={loading}>
        {loading ? "Генерирую..." : "Предложить продолжение"}
      </button>
      {contextPreview && (
        <div style={{ marginTop: 8 }}>
          <b>Контекст перед курсором:</b>
          <p>{contextPreview}</p>
        </div>
      )}
      {suggestion && (
        <div style={{ marginTop: 8 }}>
          <b>Предложенное продолжение:</b>
          <p>{suggestion}</p>
          <button onClick={applySuggestion}>Вставить в документ</button>
        </div>
      )}
    </div>
  );
};