// Runs every Java "what does this print?" card on a real JDK and checks the
// card's first accepted answer against the actual output. The runnable form
// of each card lives in content/checks/java-output.json (declarations, then
// the statements that go in main). Needs `java` (JDK 21+) on the PATH; CI
// doesn't have one, so run it by hand after changing Java cards.
// Usage: npm run check-java
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkTyped } from '../src/engine/typed.ts';

interface Program {
  decls: string;
  body: string;
  /** The card asks for the exception's name if it throws. */
  throws: boolean;
}
interface CardLike {
  id: string;
  type: string;
  accept?: string[];
  tolerance?: number;
}

const root = join(import.meta.dirname, '..');
const programs = JSON.parse(readFileSync(join(root, 'content/checks/java-output.json'), 'utf8')) as Record<string, Program>;
const cards = (JSON.parse(readFileSync(join(root, 'content/cards/java.json'), 'utf8')) as { cards: CardLike[] }).cards;

const IMPORTS = ['java.util.*', 'java.util.stream.*', 'java.util.concurrent.*', 'java.util.function.*', 'java.math.*'];
const indent = (s: string, n: number) => s.split('\n').map((l) => ' '.repeat(n) + l).join('\n');

function source(p: Program): string {
  const body = p.throws
    ? `try {\n${indent(p.body, 4)}\n} catch (Exception e) {\n    System.out.print(e.getClass().getSimpleName());\n}`
    : p.body;
  // Top-level types in the card become static nested types of Main.
  const decls = p.decls.replace(/^(class|record|enum|interface|final class) /gm, 'static $1 ');
  return `${IMPORTS.map((i) => `import ${i};`).join('\n')}\n\npublic class Main {\n${indent(decls, 4)}\n\n    public static void main(String[] args) throws Exception {\n${indent(body, 8)}\n    }\n}\n`;
}

let failed = 0;
const predict = cards.filter((c) => c.type === 'what_does_this_print');
for (const c of predict) {
  const p = programs[c.id];
  if (!p) {
    console.error(`✗ ${c.id}: no runnable program in content/checks/java-output.json`);
    failed++;
    continue;
  }
  const dir = mkdtempSync(join(tmpdir(), 'pip-java-'));
  try {
    writeFileSync(join(dir, 'Main.java'), source(p));
    let out: string;
    try {
      out = execFileSync('java', ['Main.java'], { cwd: dir, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    } catch (e) {
      const err = e as { stderr?: string; message: string };
      console.error(`✗ ${c.id}: didn't run\n${err.stderr ?? err.message}`);
      failed++;
      continue;
    }
    const ok = checkTyped(out, c.accept ?? [], { tolerance: c.tolerance }).correct;
    if (ok) console.log(`✓ ${c.id}: ${out}`);
    else {
      console.error(`✗ ${c.id}: the JDK printed "${out}", the card expects "${c.accept?.[0]}"`);
      failed++;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
console.log(`${predict.length - failed}/${predict.length} Java output cards match a real JDK.`);
if (failed > 0) process.exit(1);
