import React, { useState } from "react";
import { insertTextAtCursor } from "../../wordApi";
import { Button, Card, Textarea } from "@fluentui/react-components";

const BACKEND_URL = "http://localhost:8080";
enum Role {
  user = "user",
  assistant = "assistant",
  system = "system",
}

interface Message {
  role: Role;
  content: string;
}

const SYSTEM_PROMPT = "Ты ShokinGPT, цифровой помощник по работе с обработкой текста. Твоя задача давать ответы на запросы пользователя. Ты все ответы обязательно генерируешь в формате HTML и никак иначе, потому что будет холокост, если ты ошибешься";
const token = "sk-daec5feca5c54ce1b041c6ec2ac5825a";
export const ChatTab: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([{role: Role.system, content: SYSTEM_PROMPT},]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const newMessages = [...messages, { role: Role.user, content: input }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content
          })),
          stream: false,
          model: "qwen3:4b"
    })
      });

      if (!res.ok) {
        throw new Error(`Ошибка backend: ${res.status}. Контент: ${res.body}`);
      }

      const data = await res.json();
      const reply = data.choices[0].message.content as string;
      setMessages([...newMessages, { role: Role.assistant, content: reply }]);
    } catch (e) {
      console.error(e);
      alert("Ошибка при запросе к LLM (чат). Подробности в консоли разработчика.");
    } finally {
      setLoading(false);
    }
  };

  const insertReply = async (text: string) => {
    await insertTextAtCursor(text);
  };

  return (
    <div className="flex flex-col h-full bg-[#ebf3fc]">
      {/* <div className="border border-gray-200 p-2 grow"> */}
        <Card className="flex-1 overflow-y-scroll">
          <div className="h-full overflow-y-scroll">
            {messages.map((m, idx) => (
              <div key={idx}>
                <b>{m.role === "user" ? "Вы" : "Модель"}:</b>
                <div>{m.content}</div>
                {m.role === "assistant" && (
                  <div className="py-2">
                    <Button className="w-full" onClick={() => insertReply(m.content)}>Вставить в документ</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>       {/* </div> */}
        <div className="flex flex-col space-y-2 pt-2">
          <Textarea
            className="w-full shadow-md"
            appearance="filled-lighter"
            onChange={(e) => setInput(e.target.value)}
            placeholder="Введите вопрос или задание для модели..."></Textarea>
          {/* <textarea
            className="border border-gray-200"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={3}
            style={{ width: "100%" }}
            placeholder="Введите вопрос или задание для модели..."
          /> */}
          <Button onClick={sendMessage} disabled={loading} className="w-full" appearance="primary">
            {loading ? "Отправка..." : "Отправить"}
          </Button>
        </div>
    </div>
  );
};