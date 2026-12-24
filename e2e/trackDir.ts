import os from 'node:os';
import path from 'node:path';

/** The servers under test read this folder, never the user's tracks/. */
export const TRACK_DIR = path.join(os.tmpdir(), 'offtab-e2e-tracks');
