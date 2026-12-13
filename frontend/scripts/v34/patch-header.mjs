import fs from 'node:fs';
const input=process.argv[2],output=process.argv[3];
if(!input||!output)throw new Error('Usage: node patch-header.mjs <source> <output>');
let content=fs.readFileSync(input,'utf8');
const marker='useSitePresentationV34';
if(content.includes(marker)){
  fs.writeFileSync(output,content);
  console.log('Storefront header already has v34 presentation controls.');
  process.exit(0);
}
function once(oldText,newText){
 const first=content.indexOf(oldText);
 if(first<0||content.indexOf(oldText,first+oldText.length)>=0)throw new Error('Could not safely merge current site header; expected exactly one occurrence: '+oldText.slice(0,65));
 content=content.slice(0,first)+newText+content.slice(first+oldText.length);
}
once("import {usePreferences,PreferenceSwitch} from './presentation-preferences';",
"import {usePreferences,PreferenceSwitch} from './presentation-preferences';\nimport {useSitePresentationV34} from '@/lib/admin/use-site-presentation';");
once("export function SiteHeader(){\n const {t}=usePreferences();",
"export function SiteHeader(){\n const {t}=usePreferences();\n const presentation=useSitePresentationV34();");
once("export function SiteFooter(){const {t}=usePreferences();",
"export function SiteFooter(){const {t}=usePreferences();const presentation=useSitePresentationV34();");
once('t("Bird Electronics · Home entertainment & everyday appliances")','t(presentation.announcementLeft)');
once('t("Made for homes across Bangladesh")','t(presentation.announcementRight)');
once('<small>BETTER LIVING, BEAUTIFULLY MADE</small>','<small>{presentation.brandTagline}</small>');
once('t("Televisions, climate control, laundry and beautiful everyday appliances — carefully organized for Bangladeshi homes.")','t(presentation.footerDescription)');
fs.writeFileSync(output,content);
console.log('Site header merged safely: announcement, tagline and footer copy only.');
