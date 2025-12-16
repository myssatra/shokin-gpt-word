import React, { useState } from "react";
import { getSelectedText, insertTextAtCursor, getThreeRanges } from "../../wordApi";
import { Button, Input, Textarea } from "@fluentui/react-components";

const BACKEND_URL = "http://localhost:8080";

export const RewriteTab: React.FC = () => {
  const [instruction, setInstruction] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [rewrittenText, setRewrittenText] = useState("");
  const [loading, setLoading] = useState(false);

  const SYSTEM_PROMPT = "Ты ShokinGPT, цифровой помощник по работе с обработкой текста. Твоя задача переписать блок текста в соответствии с инстрункцией. Твой ответ - это только переписаный блок текста в формате HTML. ";
  const token = "sk-daec5feca5c54ce1b041c6ec2ac5825a";

  const loadSelection = async () => {
    const text = await getSelectedText();
    setOriginalText(text);
  };

  const testThreeSelelcts = async () => {
    await getThreeRanges();
  };

  const rewrite = async () => {
    loadSelection();

    if (!originalText.trim() || !instruction.trim()) {
      alert("Выделите текст в документе и задайте инструкцию.");
      return;
    }
    setLoading(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          sessionId: "demo-user",
          instruction,
          text: originalText
        })
      });
      if (!res.ok) {
        throw new Error(`Ошибка backend: ${res.status}`);
      }
      const data = await res.json();
      setRewrittenText(data.rewrittenText);
    } catch (e) {
      console.error(e);
      alert("Ошибка при запросе к LLM (переписывание).");
    } finally {
      setLoading(false);
    }
  };

  const applyRewrite = async () => {
    if (!rewrittenText) return;
    await insertTextAtCursor(rewrittenText);
  };

  return (
    <div className="flex justify-between flex-col flex-wrap h-full space-y-2 bg-[#ebf3fc]">
      <Button onClick={loadSelection}>Загрузить выделенный текст</Button>
      <div>
        <label>Инструкция для переписывания:</label>
        <Input
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          style={{ width: "100%" }}
          placeholder="Например: сделай текст более формальным и короче"
        />
      </div>
      <div className="grow">
        <label>Исходный текст:</label>
        <Textarea value={originalText} readOnly rows={5} className="w-full grow" />
      </div>
      <Button onClick={testThreeSelelcts} disabled={loading} appearance="primary" className="w-full">
        {loading ? "Переписываю..." : "Переписать" }
      </Button>
      {rewrittenText && (
        <>
          <div>
            <label>Новый текст:</label>
            <Textarea value={rewrittenText} readOnly rows={5} style={{ width: "100%" }} />
          </div>
          <Button onClick={applyRewrite}>Заменить выделение</Button>
        </>
      )}
    </div>
  );
};