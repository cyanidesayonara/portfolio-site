/* Shapes the fine version of a person off the main thread, so walking up to somebody never drops a frame. */
import { humanBody, type BodySpec } from './humans.ts';

self.onmessage = (e: MessageEvent<{ key: string; spec: BodySpec }>) => {
  self.postMessage({ key: e.data.key, body: humanBody(e.data.spec, true) });
};
