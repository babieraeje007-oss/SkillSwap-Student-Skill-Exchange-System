/* Shared MySQL API. No browser-local application records. */
window.SkillSwapStore={async api(action,p={},token=''){
  let r;
  try{r=await fetch('/.netlify/functions/api',{method:'POST',headers:{'Content-Type':'application/json',...(token?{'Authorization':'Bearer '+token}:{})},body:JSON.stringify({action,p})});}
  catch{throw new Error('Could not reach the online database service. Check the deployment and your connection.');}
  let j;try{j=await r.json()}catch{throw new Error('The MySQL server function is not deployed. Deploy the entire project, including Netlify Functions.');}
  if(!r.ok){const err=new Error(j.error||'The request could not be completed.');err.status=r.status;throw err;}
  return j;
}};
