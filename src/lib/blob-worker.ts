export function workerBlob(worker: Worker, payload: unknown) {
  let timer: ReturnType<typeof setTimeout>;
  return new Promise<Blob>((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Export timed out.")), 12000);
    worker.onmessage = ({ data }: MessageEvent<Blob | string>) =>
      data instanceof Blob ? resolve(data) : reject(new Error(data));
    worker.onerror = reject;
    worker.onmessageerror = reject;
    worker.postMessage(payload);
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}
