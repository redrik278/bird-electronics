// Minimal public prelaunch status; no credentials, data, catalog information or database probes.
export async function GET() {
  return new Response(JSON.stringify({brand:'Bird Electronics',mode:'public-prelaunch',commerceEnabled:false,ready:true}), {
    status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'},
  });
}
