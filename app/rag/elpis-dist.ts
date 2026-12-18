import { createRequire } from 'module';
import path from 'path';

const elpisRequire = createRequire(__filename);

export function requireElpisDist<T = unknown>(relative: string): T {
  const entry = elpisRequire.resolve('@fsiaonma/elpis');
  const root = path.dirname(entry);
  return elpisRequire(path.join(root, 'dist', relative)) as T;
}