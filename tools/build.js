// Builds the site from content/: node tools/build.js
// Writes index.html, work/*.html, ideas/*.html, sitemap.xml and robots.txt, and removes pages for anything hidden or deleted.
const fs=require('fs'),path=require('path'),{build}=require('./site-build.js');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const files={},walk=d=>fs.readdirSync(path.join(dir,d),{withFileTypes:true}).forEach(f=>{const p=d+'/'+f.name;f.isDirectory()?walk(p):files[p]=fs.readFileSync(path.join(dir,p),'utf8')});
walk('content');
for(const p of['index.html','tools/templates/idea.html'])files[p]=fs.readFileSync(path.join(dir,p),'utf8');
const existing=['work','ideas'].flatMap(d=>fs.existsSync(path.join(dir,d))?fs.readdirSync(path.join(dir,d)).map(f=>d+'/'+f):[]);
const r=build(files,{existing});
for(const[p,t]of Object.entries(r.files)){fs.mkdirSync(path.dirname(path.join(dir,p)),{recursive:true});fs.writeFileSync(path.join(dir,p),t)}
for(const p of r.remove)fs.unlinkSync(path.join(dir,p));
console.log('built',Object.keys(r.files).join(' ')+(r.remove.length?'\nremoved '+r.remove.join(' '):''));
