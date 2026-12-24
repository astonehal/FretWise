import { mkdirSync, rmSync } from 'node:fs';
import { TRACK_DIR } from './trackDir';

export default function globalSetup() {
  rmSync(TRACK_DIR, { recursive: true, force: true });
  mkdirSync(TRACK_DIR, { recursive: true });
}
