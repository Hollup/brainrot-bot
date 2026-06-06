import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { generateScript } from './scriptgen';
import { renderVideo } from './renderer';

async function main() {
  const articlePath = path.join(__dirname, 'test-script.txt');
  const article = fs.readFileSync(articlePath, 'utf-8').trim();

  console.log(`[test] Article loaded (${article.length} chars)`);
  console.log(`[test] Generating brainrot script...`);

  const script = await generateScript(article);
  console.log(`\n--- SCRIPT ---\n${script}\n--------------\n`);
  fs.writeFileSync(path.join(__dirname, '..', 'last-script.txt'), script, 'utf-8');

  const outputPath = path.join(__dirname, '..', 'output.mp4');
  console.log(`[test] Rendering video...`);
  await renderVideo(script, outputPath);
  console.log(`\n[test] Done! Saved to output.mp4`);
}

main().catch((err) => {
  if (err.response) {
    console.error('[test] HTTP Error:', err.response.status);
    console.error('[test] Response body:', JSON.stringify(err.response.data, null, 2));
  } else {
    console.error('[test] Error:', err.message);
  }
  process.exit(1);
});
