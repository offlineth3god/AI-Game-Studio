/**
 * Cloudflare Worker starter.
 * Bind Durable Objects as ROOMS and configure AI_API_URL, AI_MODEL and AI_API_KEY.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return json({ok:true, service:"AI Game Studio API", aiConfigured:!!env.AI_API_KEY, multiplayerConfigured:!!env.ROOMS});
    }
    if (url.pathname === "/api/generate" && request.method === "POST") {
      if (!env.AI_API_KEY || !env.AI_API_URL || !env.AI_MODEL) {
        return json({error:"AI backend is not configured. Set AI_API_URL, AI_MODEL and AI_API_KEY Worker variables/secrets."},503);
      }
      const body = await request.json().catch(()=>null);
      if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) return json({error:"A non-empty prompt is required."},400);
      try {
        const output = await callModel(env, body);
        return json({output, projectId:body.projectId || null, applied:false, note:"This starter returns an AI proposal. File application requires an explicit reviewed patch pipeline."});
      } catch (e) {
        return json({error:"AI provider request failed",detail:e.message},502);
      }
    }
    if (url.pathname.startsWith("/room/")) {
      if (!env.ROOMS) return json({error:"Durable Object binding ROOMS is not configured."},503);
      const roomId=url.pathname.split("/")[2] || "default";
      const id=env.ROOMS.idFromName(roomId);
      return env.ROOMS.get(id).fetch(request);
    }
    return json({error:"Not found"},404);
  }
};

async function callModel(env, body) {
  const response = await fetch(env.AI_API_URL, {
    method:"POST",
    headers:{"Authorization":`Bearer ${env.AI_API_KEY}`,"Content-Type":"application/json"},
    body:JSON.stringify({
      model:env.AI_MODEL,
      messages:[
        {role:"system",content:"You are the AI Game Director for a browser-native Three.js game project. Provide a concise implementation plan, identify files to change, explain risks, and return proposed code changes as reviewable suggestions. Do not claim code was applied or tested. Never expose secrets."},
        {role:"user",content:`Project: ${body.projectId || "unnamed"}\nContext: ${body.context || ""}\nRequest: ${body.prompt}`}
      ],
      temperature:0.2
    })
  });
  if (!response.ok) throw new Error(`Provider HTTP ${response.status}: ${(await response.text()).slice(0,500)}`);
  const data=await response.json();
  return data.choices?.[0]?.message?.content || data.output_text || JSON.stringify(data);
}

export class GameRoom {
  constructor(state, env) {
    this.state=state; this.env=env; this.clients=new Map();
    this.state.acceptWebSocket && this.state.getWebSockets().forEach(ws=>this.clients.set(ws, {id:crypto.randomUUID()}));
  }
  async fetch(request) {
    const url=new URL(request.url);
    if (request.headers.get("Upgrade")!=="websocket") return json({error:"WebSocket upgrade required"},426);
    const pair=new WebSocketPair();
    const [client,server]=Object.values(pair);
    server.accept();
    const playerId=crypto.randomUUID();
    this.clients.set(server,{id:playerId,joinedAt:Date.now()});
    server.send(JSON.stringify({type:"welcome",playerId,players:this.clients.size}));
    this.broadcast({type:"player_joined",playerId,players:this.clients.size},server);
    server.addEventListener("message",event=>{
      let msg; try{msg=JSON.parse(event.data)}catch{return}
      if(!msg || typeof msg.type!=="string")return;
      // Minimal shape validation only. Production combat/state authority must be implemented server-side.
      if(msg.type==="state" && validState(msg.state)){
        this.broadcast({type:"state",playerId,state:msg.state},server);
      } else if(msg.type==="ping") {
        server.send(JSON.stringify({type:"pong",time:Date.now()}));
      }
    });
    const close=()=>{this.clients.delete(server);this.broadcast({type:"player_left",playerId,players:this.clients.size})};
    server.addEventListener("close",close);server.addEventListener("error",close);
    return new Response(null,{status:101,webSocket:client});
  }
  broadcast(data,except=null){
    const payload=JSON.stringify(data);
    for(const ws of this.clients.keys()){if(ws!==except){try{ws.send(payload)}catch{this.clients.delete(ws)}}}
  }
}
function validState(s){
  if(!s||typeof s!=="object")return false;
  const nums=[s.x,s.y,s.z,s.yaw];
  return nums.every(n=>typeof n==="number"&&Number.isFinite(n)&&Math.abs(n)<100000);
}
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"}})}
