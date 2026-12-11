import http from "node:http";
let last=null;
const server=http.createServer(async(req,res)=>{
 res.setHeader("content-type","application/json");
 if(req.method==="POST"&&req.url==="/send"){let raw="";for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw||"{}");const match=String(body.html||"").match(/<strong[^>]*>(\d{6})<\/strong>/);if(!body.to||!match){res.writeHead(400);return res.end(JSON.stringify({success:false}))}last={to:body.to,code:match[1],subject:body.subject};res.end(JSON.stringify({success:true}));return}
 if(req.method==="GET"&&req.url==="/latest"){res.end(JSON.stringify(last||{}));return}
 res.writeHead(404);res.end(JSON.stringify({success:false}));
});
server.listen(8789,"127.0.0.1");
