import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { renderVideo } from './renderer';

async function main() {
  const scriptPath = path.join(__dirname, '..', 'last-script.txt');
  if (!fs.existsSync(scriptPath)) {
    console.error('[render] last-script.txt not found — run npm test first to generate one');
    process.exit(1);
  }

  const script = fs.readFileSync(scriptPath, 'utf-8').trim();
  console.log(`[render] Using script from last-script.txt (${script.length} chars)`);
  console.log(`\n--- SCRIPT ---\n${script}\n--------------\n`);

  const outputPath = path.join(__dirname, '..', 'output.mp4');
  await renderVideo(script, outputPath);
  console.log(`\n[render] Done! Saved to output.mp4`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
