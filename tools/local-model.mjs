import { Wllama } from '@wllama/wllama';
import binary from '@wllama/wllama/esm/wasm/wllama.wasm';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

// Official Qwen3-1.7B-Q8_0, checked before the GGUF parser sees the file.
export async function verify(file, signal, progress) {
  const hash = sha256.create();
  const step = 8 * 1024 * 1024;
  for (let i = 0; i < file.size; i += step) {
    signal.throwIfAborted();
    hash.update(new Uint8Array(await file.slice(i, i + step).arrayBuffer()));
    progress(Math.min(100, Math.floor(((i + step) * 100) / file.size)));
  }
  if (bytesToHex(hash.digest()) !== '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a')
    throw Error('digest');
}
const mute = () => {};
export async function infer(file, messages, labels, signal, status) {
  signal.throwIfAborted();
  const url = URL.createObjectURL(new Blob([binary], { type: 'application/wasm' }));
  const client = new Wllama(
    { default: url },
    { suppressNativeLog: true, logger: { log: mute, debug: mute, warn: mute, error: mute } },
  );
  const cancel = () => void client.exit();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await client.loadModel([file], { n_ctx: 4096, n_threads: 1, n_gpu_layers: 0, reasoning: false });
    signal.throwIfAborted();
    status('正在结合你选择的资料梳理…');
    const schema = {
      type: 'object',
      properties: Object.fromEntries(labels.map((k) => [k, { type: 'string' }])),
      required: labels,
      additionalProperties: false,
    };
    const response = await client.createChatCompletion({
      messages,
      temperature: 0.25,
      top_p: 0.85,
      seed: 17,
      max_tokens: 560,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_schema', json_schema: { name: 'reflection', strict: true, schema } },
    });
    signal.throwIfAborted();
    return response.choices[0].message.content;
  } finally {
    signal.removeEventListener('abort', cancel);
    await client.exit();
    URL.revokeObjectURL(url);
  }
}
