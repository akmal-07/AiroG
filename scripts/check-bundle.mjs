import { readdirSync, statSync } from 'node:fs';

const assets = new URL('../dist/assets/', import.meta.url);
const entries = readdirSync(assets).filter((file) => /^index-.+\.js$/.test(file));
const maxBytes = 183_500;
if (entries.length !== 1) throw new Error('Expected exactly one Vite entry bundle.');
const file = entries[0];
const { size } = statSync(new URL(file, assets));
if (size > maxBytes) throw new Error(file + ' is ' + size + ' bytes (limit: ' + maxBytes + ').');
console.log(file + ': ' + size + ' / ' + maxBytes + ' raw bytes');
