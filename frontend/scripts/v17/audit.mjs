import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || process.cwd();
const excluded = new Set(['node_modules','.next','.git','.bird-install-backups','.bird-release-staging','.vercel','private','PRIVATE_ADMIN']);
const extension = /\.(tsx?|jsx?|mjs|cjs|css|json|html|md)$/i;
const media = /(?:https?:\/\/[^\s'"`<>\\]+\.(?:png|jpe?g|svg|webp|gif)(?:\?[^\s'"`<>\\]*)?|(?:\/?public\/|\/?images?\/|\/brand-logos\/)[^\s'"`<>\\]+\.(?:png|jpe?g|svg|webp|gif))/gi;
const emoji = /[\p{Extended_Pictographic}]/u;
const findings=[];
let scanned=0, emojiFiles=0, mediaReferences=0;
function walk(folder){
 if(!fs.existsSync(folder))return;
 for(const item of fs.readdirSync(folder,{withFileTypes:true})){
   if(excluded.has(item.name)||item.name.startsWith('.bird'))continue;
   const full=path.join(folder,item.name);
   if(item.isDirectory())walk(full);
   else if(item.isFile()&&extension.test(item.name)){
     const bytes=fs.statSync(full).size;
     if(bytes>3_000_000)continue;
     const text=fs.readFileSync(full,'utf8');scanned++;
     const relative=path.relative(root,full).replaceAll('\\','/');
     if(emoji.test(text) && !relative.startsWith('tests/')&&!relative.includes('bird-v17')){
       emojiFiles++;if(findings.length<600)findings.push({file:relative,type:'cartoon-or-emoji-reference',status:'review-needed'});
     }
     const list=[...text.matchAll(media)].map(x=>x[0]);mediaReferences+=list.length;
     for(const url of list.slice(0,20)){
       if(findings.length>=600)break;
       const bundled=url.includes('/bird-v17/photos/');
       findings.push({file:relative,type:'media-reference',value:url.slice(0,240),status:bundled?'licensed-source-listed-verify-depictions':'rights-not-verified'});
     }
   }
 }
}
for(const dir of ['src','public','research','scripts'])walk(path.join(root,dir));
const photoManifest=JSON.parse(fs.readFileSync(path.join(root,'public','bird-v17','photo-sources.json'),'utf8'));
const photoDir=path.join(root,'public','bird-v17','photos');
const ready=photoManifest.photos.filter(p=>fs.existsSync(path.join(photoDir,p.key+'.jpg')));
const report={version:'v17',generatedAt:new Date().toISOString(),policy:'This is an automated triage, NOT a legal clearance certificate.',sourceFilesScanned:scanned,emojiBearingFiles:emojiFiles,detectedMediaReferences:mediaReferences,documentedFreeUsePhotoPages:photoManifest.photos.length,downloadedCategoryPhotos:ready.length,categoryPhotoGaps:photoManifest.pendingExactPhotoCategories,brandMarks:'Trademark permissions separate from photograph copyright; brand logos must be approved for commercial use.',imageRights:'Existing catalog/product images and page media are UNVERIFIED until supplier or source permission is documented.',found:findings};
const dest=path.join(root,'research','catalog','v17-media-copyright-audit.json');
fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(report,null,2));
console.log('V17 MEDIA RIGHTS AUDIT',JSON.stringify({sourceFilesScanned:scanned,emojiBearingFiles:emojiFiles,detectedMediaReferences:mediaReferences,documentedPexelsPhotoPages:photoManifest.photos.length,downloadedPhotos:ready.length,pendingCategories:report.categoryPhotoGaps.length,unverifiedExistingMedia:findings.filter(x=>x.status==='rights-not-verified').length,report:dest}));
