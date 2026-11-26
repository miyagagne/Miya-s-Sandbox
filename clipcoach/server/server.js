// ClipCoach backend — zero dependencies, Node 18+. Serves the app, handles YouTube OAuth,
// stores scheduled posts and uploads them when due.
//   YT_CLIENT_ID=… YT_CLIENT_SECRET=… BASE_URL=http://localhost:8787 node server.js
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=+process.env.PORT||8787,BASE=process.env.BASE_URL||`http://localhost:${PORT}`;
const G={auth:process.env.G_AUTH_URL||"https://accounts.google.com/o/oauth2/v2/auth",
 token:process.env.G_TOKEN_URL||"https://oauth2.googleapis.com/token",
 upload:process.env.G_UPLOAD_URL||"https://www.googleapis.com/upload/youtube/v3/videos"};
const DATA=path.join(__dirname,"data"),VIDS=path.join(DATA,"videos"),DB=path.join(DATA,"db.json");
fs.mkdirSync(VIDS,{recursive:true});
let db={sessions:{},posts:[]};try{db=JSON.parse(fs.readFileSync(DB,"utf8"))}catch(e){}
const persist=()=>fs.writeFileSync(DB,JSON.stringify(db,null,1));
const ytReady=()=>!!(process.env.YT_CLIENT_ID&&process.env.YT_CLIENT_SECRET);
const MAX=300*1024*1024;

const json=(res,code,o)=>{res.writeHead(code,{"content-type":"application/json"});res.end(JSON.stringify(o))};
function session(req,res){const m=/cc_sid=([a-f0-9]{32})/.exec(req.headers.cookie||"");let sid=m&&m[1];
  if(!sid||!db.sessions[sid]){sid=crypto.randomBytes(16).toString("hex");db.sessions[sid]={};persist();
    res.setHeader("set-cookie",`cc_sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`)}
  return sid}
const safeReturn=r=>{try{const u=new URL(r,BASE);return u.origin===new URL(BASE).origin?u.href:BASE+"/"}catch(e){return BASE+"/"}};

async function refresh(sess){const yt=sess.youtube;if(yt.expires>Date.now()+60000)return yt.access;
  const r=await fetch(G.token,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({
    client_id:process.env.YT_CLIENT_ID,client_secret:process.env.YT_CLIENT_SECRET,refresh_token:yt.refresh,grant_type:"refresh_token"})});
  const j=await r.json();if(!r.ok)throw new Error("token refresh failed: "+(j.error_description||j.error));
  yt.access=j.access_token;yt.expires=Date.now()+j.expires_in*1000;persist();return yt.access}

async function uploadYouTube(post){
  const sess=db.sessions[post.sid];if(!sess||!sess.youtube)throw new Error("YouTube not connected");
  const token=await refresh(sess),file=path.join(VIDS,post.id+".webm"),size=fs.statSync(file).size;
  const lines=post.caption.trim().split("\n"),title=(lines[0]||"New video").slice(0,90);
  const meta={snippet:{title:title+" #Shorts",description:(post.caption+"\n\n"+post.tags).trim(),categoryId:"22"},status:{privacyStatus:process.env.YT_PRIVACY||"public",selfDeclaredMadeForKids:false}};
  const init=await fetch(`${G.upload}?uploadType=resumable&part=snippet,status`,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json; charset=UTF-8","x-upload-content-type":"video/webm","x-upload-content-length":String(size)},body:JSON.stringify(meta)});
  if(!init.ok)throw new Error("YouTube init "+init.status+" "+await init.text());
  const put=await fetch(init.headers.get("location"),{method:"PUT",headers:{"content-type":"video/webm","content-length":String(size)},body:fs.readFileSync(file)});
  if(!put.ok)throw new Error("YouTube upload "+put.status+" "+await put.text());
  return (await put.json()).id}

const NOT_YET={tiktok:"TikTok posting needs an approved TikTok Content Posting API app.",instagram:"Instagram posting needs a Meta app with instagram_content_publish approval and a Business/Creator account."};
async function runDue(){
  for(const p of db.posts){if(p.status!=="scheduled"||p.at>Date.now())continue;p.status="posting";persist();p.results={};
    for(const pl of p.platforms){try{p.results[pl]=pl==="youtube"?{ok:true,id:await uploadYouTube(p)}:{ok:false,error:NOT_YET[pl]||"unsupported"}}catch(e){p.results[pl]={ok:false,error:e.message}}}
    const r=Object.values(p.results);p.status=r.every(x=>x.ok)?"posted":r.some(x=>x.ok)?"partly posted":"failed";persist()}}
setInterval(()=>runDue().catch(console.error),15000);

function readBody(req){return new Promise((ok,no)=>{const parts=[];let n=0;req.on("data",c=>{n+=c.length;if(n>MAX){no(new Error("too large"));req.destroy()}else parts.push(c)});req.on("end",()=>ok(Buffer.concat(parts)));req.on("error",no)})}

http.createServer(async(req,res)=>{try{
  const u=new URL(req.url,BASE),sid=session(req,res),sess=db.sessions[sid];
  if(u.pathname==="/api/status")return json(res,200,{live:true,platforms:{youtube:{available:ytReady(),connected:!!sess.youtube},tiktok:{available:false,note:NOT_YET.tiktok},instagram:{available:false,note:NOT_YET.instagram}}});
  if(u.pathname==="/auth/youtube"){if(!ytReady())return json(res,501,{error:"Set YT_CLIENT_ID and YT_CLIENT_SECRET on the server."});
    const state=crypto.randomBytes(12).toString("hex");sess.state=state;sess.ret=safeReturn(u.searchParams.get("return"));persist();
    const q=new URLSearchParams({client_id:process.env.YT_CLIENT_ID,redirect_uri:BASE+"/auth/youtube/callback",response_type:"code",scope:"https://www.googleapis.com/auth/youtube.upload",access_type:"offline",prompt:"consent",state});
    res.writeHead(302,{location:G.auth+"?"+q});return res.end()}
  if(u.pathname==="/auth/youtube/callback"){if(!sess.state||u.searchParams.get("state")!==sess.state)return json(res,400,{error:"bad state"});
    const r=await fetch(G.token,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:u.searchParams.get("code")||"",client_id:process.env.YT_CLIENT_ID,client_secret:process.env.YT_CLIENT_SECRET,redirect_uri:BASE+"/auth/youtube/callback",grant_type:"authorization_code"})});
    const j=await r.json();if(!r.ok)return json(res,400,{error:j.error_description||j.error});
    sess.youtube={access:j.access_token,refresh:j.refresh_token||(sess.youtube||{}).refresh,expires:Date.now()+j.expires_in*1000};delete sess.state;persist();
    res.writeHead(302,{location:sess.ret||"/"});return res.end()}
  if(u.pathname==="/api/disconnect"&&req.method==="POST"){delete sess.youtube;persist();return json(res,200,{ok:true})}
  if(u.pathname==="/api/posts"&&req.method==="POST"){
    const platforms=(u.searchParams.get("platforms")||"").split(",").filter(Boolean),at=+u.searchParams.get("at");
    if(!platforms.length||!at)return json(res,400,{error:"platforms and at required"});
    if(platforms.includes("youtube")&&!sess.youtube)return json(res,400,{error:"Connect YouTube first."});
    const body=await readBody(req);if(!body.length)return json(res,400,{error:"video body required"});
    const id=crypto.randomBytes(8).toString("hex");fs.writeFileSync(path.join(VIDS,id+".webm"),body);
    const post={id,sid,at,platforms,caption:u.searchParams.get("caption")||"",tags:u.searchParams.get("tags")||"",status:"scheduled"};db.posts.push(post);persist();return json(res,201,post)}
  if(u.pathname==="/api/posts"&&req.method==="GET")return json(res,200,db.posts.filter(p=>p.sid===sid).map(({sid:_,...p})=>p));
  const del=/^\/api\/posts\/([a-f0-9]+)$/.exec(u.pathname);
  if(del&&req.method==="DELETE"){const p=db.posts.find(x=>x.id===del[1]&&x.sid===sid);if(!p||p.status!=="scheduled")return json(res,404,{error:"not found or already processed"});
    db.posts=db.posts.filter(x=>x!==p);try{fs.unlinkSync(path.join(VIDS,p.id+".webm"))}catch(e){}persist();return json(res,200,{ok:true})}
  if(req.method==="GET"&&(u.pathname==="/"||u.pathname==="/index.html")){res.writeHead(200,{"content-type":"text/html"});return res.end(fs.readFileSync(path.join(__dirname,"..","index.html")))}
  json(res,404,{error:"not found"})}catch(e){console.error(e);json(res,500,{error:e.message})}
}).listen(PORT,()=>console.log(`ClipCoach on ${BASE} — YouTube ${ytReady()?"configured":"NOT configured (set YT_CLIENT_ID/YT_CLIENT_SECRET)"}`));
