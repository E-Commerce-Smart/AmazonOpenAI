// OWNER: Wadea (wadea) — lets Node import the TypeScript files of functions/src (used by the local mail server).
//  1) resolve: those files import each other without ".ts", so we add it.
//  2) load: Node cannot run every TypeScript feature by itself (for example constructor parameter properties),
//     so the TypeScript compiler that is already installed turns the file into plain JavaScript.
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

export async function resolve(specifier, context, nextResolve) {
  const isRelativeWithoutExtension = specifier.startsWith('.') && !/\.\w+$/.test(specifier);
  if (isRelativeWithoutExtension) {
    try {
      return await nextResolve(`${specifier}.ts`, context);
    } catch {
      // not a .ts file: fall through to the normal lookup
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (!url.endsWith('.ts')) return nextLoad(url, context);
  const source = await readFile(new URL(url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return { format: 'module', source: outputText, shortCircuit: true };
}
