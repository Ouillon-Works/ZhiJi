// Received once from the native activity, addressed exclusively to the packaged origin.
let channel, sequence = 0;
const pending = new Map();
window.addEventListener('message', event => {
  if (channel || event.data !== 'zhiji-local' || event.ports.length !== 1 ||
      location.origin !== 'https://appassets.androidplatform.net' || window !== top) return;
  channel = event.ports[0];
  channel.onmessage = ({data}) => {
    const [id, result] = String(data).split(':');
    pending.get(Number(id))?.(result);
  };
});

export function saveAndroidBackup(data) {
  if (!channel || typeof data !== 'string' || data.length > 5000000) return false;
  channel.postMessage(JSON.stringify({op:'save',data}));
  return true;
}

export function authorize(url, signal) {
  signal.throwIfAborted();
  if (!channel) throw Error('未连接本机服务，请重新打开知己。');
  const seq = ++sequence;
  return new Promise((resolve, reject) => {
    const finish = result => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      pending.delete(seq);
      if (result === 'ok') resolve();
      else reject(Error('未获得本次连接授权。'));
    };
    const abort = () => finish('abort');
    const timer = setTimeout(abort, 3000);
    signal.addEventListener('abort', abort, {once:true});
    pending.set(seq, finish);
    channel.postMessage(JSON.stringify({op:'authorize',seq,url}));
  });
}

export function clearAuthorization() {
  channel?.postMessage(JSON.stringify({op:'reset'}));
}

// The host consumes IME insets and changes the viewport. Only scroll on occlusion.
let frame;
window.addEventListener('resize', () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const el = document.activeElement;
    if (!el?.matches('input,textarea,[contenteditable=true]')) return;
    const rect = el.getBoundingClientRect();
    if (rect.height < innerHeight && (rect.bottom > innerHeight || rect.top < 0))
      el.scrollIntoView({block:'nearest',behavior:'instant'});
  });
});
