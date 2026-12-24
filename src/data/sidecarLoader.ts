import { parseSidecarText, sidecarNameFor, type SidecarResult } from '../lib/sidecar.ts';

export const MAX_SIDECAR_BYTES = 1_048_576;

/** A browser File satisfies this. */
export interface SidecarFile {
  readonly name: string;
  readonly size: number;
  text(): Promise<string>;
}

function reasonFor(error: unknown): string {
  return error instanceof Error || error instanceof DOMException
    ? `${error.name}: ${error.message}`
    : 'unknown error';
}

/** `files`: the files in the same folder as the audio file. Never rejects. */
export async function loadSidecar(
  audioFileName: string,
  files: Iterable<SidecarFile>,
): Promise<SidecarResult> {
  const fileName = sidecarNameFor(audioFileName);
  const failure = (kind: 'missing-sidecar' | 'unreadable-file', problem: string) => ({
    ok: false as const,
    kind,
    fileName,
    message: `${fileName}: ${problem}`,
  });

  // One catch for the whole body: the files are the caller's, and even building a result can
  // throw (the joined message of a huge number of errors can exceed the string limit).
  try {
    const candidates = Array.from(files);
    const file = candidates.find((candidate) => candidate.name === fileName);
    if (!file) {
      const lower = fileName.toLowerCase();
      const near = candidates.find((candidate) => candidate.name.toLowerCase() === lower);
      const hint = near
        ? `. ${near.name} exists, but the name must match exactly: rename it to ${fileName}`
        : '';
      return failure(
        'missing-sidecar',
        `no sidecar file with this name beside ${audioFileName}${hint}`,
      );
    }
    if (file.size > MAX_SIDECAR_BYTES) {
      return failure(
        'unreadable-file',
        `the file is too large (${file.size} bytes; the limit is ${MAX_SIDECAR_BYTES})`,
      );
    }
    return parseSidecarText(await file.text(), fileName);
  } catch (error) {
    return failure('unreadable-file', `the file could not be read (${reasonFor(error)})`);
  }
}
