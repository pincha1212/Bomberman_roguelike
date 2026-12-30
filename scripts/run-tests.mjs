import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const TEST_FILE_PATTERN = /\.test\.(?:ts|tsx|mts|cts)$/;
const FLAGS_WITH_VALUE = new Set([
  '--test-reporter',
  '--test-reporter-destination',
  '--test-name-pattern',
  '--test-skip-pattern',
  '--test-shard',
  '--test-concurrency',
  '--tsconfig',
]);

function collectTestFiles(dir, rootDir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTestFiles(fullPath, rootDir));
    } else if (entry.isFile() && TEST_FILE_PATTERN.test(entry.name)) {
      files.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
    }
  }

  return files;
}

function parseArgs(argv) {
  const flags = [];
  const requestedFiles = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      continue;
    }
    if (arg.startsWith('-')) {
      flags.push(arg);
      if (FLAGS_WITH_VALUE.has(arg) && i + 1 < argv.length) {
        flags.push(argv[++i]);
      }
      continue;
    }
    requestedFiles.push(arg);
  }

  return { flags, requestedFiles };
}

const rootDir = process.cwd();
const { flags, requestedFiles } = parseArgs(process.argv.slice(2));

let testFiles = [];
if (requestedFiles.length > 0) {
  for (const file of requestedFiles) {
    const resolved = path.resolve(rootDir, file);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      console.error(`Test file not found: ${file}`);
      process.exit(1);
    }
    testFiles.push(path.relative(rootDir, resolved).split(path.sep).join('/'));
  }
  testFiles.sort();
} else {
  const srcDir = path.join(rootDir, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error('Source directory "src" not found.');
    process.exit(1);
  }
  testFiles = collectTestFiles(srcDir, rootDir).sort();
}

if (testFiles.length === 0) {
  console.error('No test files found under src/.');
  process.exit(1);
}

console.log(`Running ${testFiles.length} test suite(s):`);
for (const file of testFiles) {
  console.log(`  - ${file}`);
}

const require = createRequire(import.meta.url);
const tsxCliPath = require.resolve('tsx/cli');

const result = spawnSync(process.execPath, [tsxCliPath, '--test', ...flags, ...testFiles], {
  cwd: rootDir,
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

if (result.signal) {
  console.error(`Test runner terminated by signal: ${result.signal}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
