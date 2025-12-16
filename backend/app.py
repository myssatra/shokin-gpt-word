from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import os
import json
from typing import List, Optional, Dict, Any

VLLM_URL = os.getenv("VLLM_URL", "http://vllm:8000/v1/chat/completions")

app = FastAPI(
    title="Word LLM Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- МОДЕЛИ ДАННЫХ ----------

class ChatMessage(BaseModel):
    role: str  # "system" | "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    sessionId: str
    messages: List[ChatMessage]
    stream: bool = False
    model: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    usage: Optional[Dict[str, Any]] = None


class RewriteRequest(BaseModel):
    sessionId: str
    instruction: str
    text: str


class RewriteResponse(BaseModel):
    rewrittenText: str
    notes: Optional[str] = None
    usage: Optional[Dict[str, Any]] = None


class AutocompleteRequest(BaseModel):
    sessionId: str
    context: str
    maxTokens: int = 64
    temperature: float = 0.3


class AutocompleteResponse(BaseModel):
    suggestion: str
    usage: Optional[Dict[str, Any]] = None


class FactSource(BaseModel):
    title: str
    url: str


class Fact(BaseModel):
    id: int
    quote: str
    status: str  # "correct" | "incorrect" | "uncertain"
    explanation: Optional[str] = None
    sources: Optional[List[FactSource]] = None


class FactCheckRequest(BaseModel):
    sessionId: str
    text: str
    maxFacts: int = 20


class FactCheckResponse(BaseModel):
    facts: List[Fact]
    summary: str
    usage: Optional[Dict[str, Any]] = None


# ---------- ВСПОМОГАТЕЛЬНАЯ ФУНКЦИЯ ДЛЯ ВЫЗОВА vLLM ----------

async def call_vllm_chat(
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        max_tokens: Optional[int] = None,
        temperature: Optional[float] = None,
        timeout: int = 300,
) -> Dict[str, Any]:
    payload: Dict[str, Any] = {
        "model": model or "openai/gpt-oss-20b",
        "messages": messages,
        "stream": False,
    }
    if max_tokens is not None:
        payload["max_tokens"] = max_tokens
    if temperature is not None:
        payload["temperature"] = temperature

    async with httpx.AsyncClient(timeout=timeout) as client:
        try:
            r = await client.post(VLLM_URL, json=payload)
            r.raise_for_status()
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"Ошибка вызова vLLM: {str(e)}")
    return r.json()


# ---------- ЭНДПОИНТЫ ----------

@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    data = await call_vllm_chat(
        messages=[m.dict() for m in req.messages],
        model=req.model,
        timeout=120,
    )
    reply = data["choices"][0]["message"]["content"]
    usage = data.get("usage")
    return ChatResponse(reply=reply, usage=usage)


@app.post("/rewrite", response_model=RewriteResponse)
async def rewrite(req: RewriteRequest):
    system_prompt = (
        "Ты — профессиональный русскоязычный редактор текста, встроенный в Microsoft Word. "
        "Твоя задача — переписать текст пользователя согласно инструкции. "
        "Сохраняй исходный смысл, но меняй стиль/длину/тон по запросу. "
        "Отвечай ТОЛЬКО переписанным текстом, без пояснений, без разметки, без списков, "
        "если это явно не просили в инструкции."
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user",
            "content": f"Инструкция: {req.instruction}\n\nТекст:\n{req.text}",
        },
    ]
    data = await call_vllm_chat(messages=messages, model="openai/gpt-oss-20b", timeout=180)
    rewritten = data["choices"][0]["message"]["content"]
    usage = data.get("usage")
    return RewriteResponse(rewrittenText=rewritten, usage=usage)


@app.post("/autocomplete", response_model=AutocompleteResponse)
async def autocomplete(req: AutocompleteRequest):
    system_prompt = (
        "Ты — ассистент автодополнения текста в текстовом редакторе. "
        "Продолжи данный русскоязычный текст естественно, так, как будто пользователь сам пишет дальше. "
        "НЕ повторяй уже существующий текст, дай только продолжение. "
        "Избегай начала с кавычек или странной пунктуации, если контекст этого явно не требует."
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": req.context},
    ]
    data = await call_vllm_chat(
        messages=messages,
        model="openai/gpt-oss-20b",
        max_tokens=req.maxTokens,
        temperature=req.temperature,
        timeout=90,
    )
    suggestion = data["choices"][0]["message"]["content"]
    usage = data.get("usage")
    return AutocompleteResponse(suggestion=suggestion, usage=usage)


@app.post("/fact-check", response_model=FactCheckResponse)
async def fact_check(req: FactCheckRequest):
    system_prompt = (
        "Ты — русскоязычный агент факт-чекинга, встроенный в Microsoft Word. "
        "Проанализируй переданный текст и выдели до {max_facts} отдельных фактических утверждений "
        "(числа, даты, исторические факты, научные заявления и т.п.). "
        "Для каждого утверждения определи, насколько оно вероятно 'correct' (верно), "
        "'incorrect' (ошибочно) или 'uncertain' (неопределённо). "
        "Кратко объясни вывод.\n\n"
        "Если ты можешь предложить возможные источники, верни список объектов с полями "
        "'title' и 'url'. Ссылки могут быть ориентировочными, но должны выглядеть как реальные URL.\n\n"
        "Ответь ТОЛЬКО валидным JSON-объектом следующего вида (без дополнительного текста до или после):\n"
        "{{\n"
        '  "facts": [\n'
        "    {{\n"
        '      "id": 1,\n'
        '      "quote": "строка (конкретное утверждение из текста)",\n'
        '      "status": "correct|incorrect|uncertain",\n'
        '      "explanation": "строка с объяснением",\n'
        '      "sources": [{{"title": "строка", "url": "строка"}}]\n'
        "    }}, ...\n"
        "  ],\n"
        '  "summary": "строка (краткий итог проверки фактов на русском)"\n'
        "}}\n\n"
        "Никакого другого текста, только JSON."
    ).format(max_facts=req.maxFacts)

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": req.text},
    ]

    data = await call_vllm_chat(messages=messages, model="openai/gpt-oss-20b", timeout=300)
    content = data["choices"][0]["message"]["content"]

    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Агент факт-чекинга вернул невалидный JSON.",
        )

    facts_raw = parsed.get("facts", [])
    facts: list[Fact] = []
    for f in facts_raw:
        sources = f.get("sources") or []
        fact_sources = [FactSource(**s) for s in sources]
        facts.append(
            Fact(
                id=f.get("id", len(facts) + 1),
                quote=f.get("quote", ""),
                status=f.get("status", "uncertain"),
                explanation=f.get("explanation"),
                sources=fact_sources,
            )
        )
    summary = parsed.get("summary", "")
    usage = data.get("usage")

    return FactCheckResponse(facts=facts, summary=summary, usage=usage)
