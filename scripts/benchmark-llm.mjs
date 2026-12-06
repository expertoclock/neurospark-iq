const baseUrl = process.env.OLLAMA_BASE_URL ?? 'http://ollama:11434';
const model = process.env.LLM_MODEL ?? 'lfm3:1.7b';
const startedAt = performance.now();

const response = await fetch(`${baseUrl}/api/chat`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model,
    stream: true,
    think: false,
    options: {
      num_ctx: 4096,
      num_thread: 2,
      num_predict: 120,
      temperature: 0.1,
      top_k: 50,
      repeat_penalty: 1.1,
    },
    messages: [
      {
        role: 'user',
        content: 'Write one short sentence about visual thinking.',
      },
    ],
  }),
  signal: AbortSignal.timeout(120_000),
});

if (!response.ok || !response.body) {
  throw new Error(`Ollama returned ${response.status}`);
}

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = '';
let firstTokenMs;
let content = '';
let finalEvent;

while (true) {
  const { done, value } = await reader.read();

  if (done) {
    break;
  }

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() ?? '';

  for (const line of lines) {
    if (!line.trim()) {
      continue;
    }

    const event = JSON.parse(line);

    if (event.message?.content) {
      firstTokenMs ??= performance.now() - startedAt;
      content += event.message.content;
    }

    if (event.done) {
      finalEvent = event;
    }
  }
}

const totalMs = performance.now() - startedAt;
const evalCount = finalEvent?.eval_count ?? null;
const evalDurationMs =
  typeof finalEvent?.eval_duration === 'number' ? finalEvent.eval_duration / 1_000_000 : null;

process.stdout.write(
  `${JSON.stringify(
    {
      model,
      ttftMs: firstTokenMs === undefined ? null : Math.round(firstTokenMs),
      totalMs: Math.round(totalMs),
      evalCount,
      evalDurationMs: evalDurationMs === null ? null : Math.round(evalDurationMs),
      tokensPerSecond:
        evalCount && evalDurationMs
          ? Math.round((evalCount / evalDurationMs) * 1000 * 10) / 10
          : null,
      content: content.trim(),
    },
    null,
    2,
  )}\n`,
);
