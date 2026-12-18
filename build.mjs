import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script>/g, '<\\/script>');
const css = fs.readFileSync('web/style.css', 'utf8');
let html = fs.readFileSync('web/template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
for (const outputDir of ['dist', 'android-kit/www']) {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.cpSync('web/pwa', outputDir, { recursive: true });
  fs.writeFileSync(`${outputDir}/index.html`, html);
}
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
