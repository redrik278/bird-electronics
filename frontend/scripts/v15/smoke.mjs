const url=process.argv[2]||'http://127.0.0.1:3000';
for(const [path,acceptable] of [['/',[200]],['/shop',[200]],['/v15-checkout',[200]],['/api/health',[200]],['/api/v15/health',[200,503]],['/api/v15/products',[200,503]]]){
 try{
  const response=await fetch(url+path,{signal:AbortSignal.timeout(10000)});
  if(!acceptable.includes(response.status))throw new Error(`HTTP ${response.status}`);
  console.log('PASS',path,'HTTP',response.status);
 }catch(e){console.error('FAIL',path,e.message);process.exitCode=1;}
}
