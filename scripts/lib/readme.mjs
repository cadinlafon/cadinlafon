import { readFileSync, writeFileSync } from 'node:fs';

// Replace the text between <!-- NAME:START --> and <!-- NAME:END --> in a file.
// Leaves the file untouched (and warns) if the markers are missing.
export function replaceBlock(file, name, content) {
  const src = readFileSync(file, 'utf8');
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  if (!re.test(src)) {
    console.warn(`README: markers for ${name} not found, skipped`);
    return false;
  }
  const next = src.replace(re, (_, a, b) => `${a}\n${content}\n${b}`);
  if (next !== src) writeFileSync(file, next);
  console.log(`README: ${name} block ${next === src ? 'unchanged' : 'updated'}`);
  return true;
}
