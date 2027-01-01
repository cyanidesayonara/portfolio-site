/* Shapes the fine version of a person off the main thread, so walking up to somebody never drops a frame. */
import { humanBody, type BodySpec } from './humans.ts';
import { loadPeople } from './people.ts';

self.onmessage = (e: MessageEvent<{ people: ArrayBuffer } | { key: string; spec: BodySpec }>) => {
  if ('people' in e.data) { loadPeople(e.data.people); return; }
  self.postMessage({ key: e.data.key, body: humanBody(e.data.spec, true) });
};
