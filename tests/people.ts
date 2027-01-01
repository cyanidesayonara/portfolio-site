import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadPeople, peopleLoaded } from '../src/scripts/walk/people.ts';

/** The bodies, for tests that build somebody. */
export function loadTestPeople() {
  if (peopleLoaded()) return;
  const b = gunzipSync(readFileSync(new URL('../src/scripts/walk/data/people.bin', import.meta.url)));
  loadPeople(new Uint8Array(b).buffer);
}
