import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('Project root required');
const file = path.join(root,'src','app','layout.tsx');
if (!fs.existsSync(file)) throw new Error('Compatible src/app/layout.tsx not found; refusing blind integration');
let source = fs.readFileSync(file,'utf8');
const css = "import './bird-v17.css';";
if (!source.includes(css)) {
  const imports = [...source.matchAll(/^import\s+['"]\.\/[^'"]+\.css['"];?\s*$/gm)];
  if (imports.length) {
    const last=imports.at(-1); const index=(last.index??0)+last[0].length;
    source=source.slice(0,index)+'\n'+css+source.slice(index);
  } else {
    const firstImport=source.match(/^import\s+[^\n]+/m);
    if (!firstImport) throw new Error('No compatible layout import found');
    source=source.replace(firstImport[0],css+'\n'+firstImport[0]);
  }
}
const snippet='        <script src="/bird-v17/site.js" defer></script>\n';
if (!source.includes('/bird-v17/site.js')) {
  if (!/<\/body\s*>/i.test(source)) throw new Error('No body close tag found; refusing blind injection');
  source=source.replace(/<\/body\s*>/i,snippet+'      </body>');
}
fs.writeFileSync(file,source,'utf8');
console.log('V17 layout integration complete: CSS and deferred enhancement runtime');
