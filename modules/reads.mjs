export function withListTimeout(query,ms=12000){
 let timeout;
 const controller=typeof query?.abortSignal==="function"&&typeof AbortController==="function"?new AbortController():null;
 const task=controller?query.abortSignal(controller.signal):query;
 return Promise.race([task,new Promise((_,reject)=>{
  timeout=setTimeout(()=>{
   reject(Object.assign(new Error("응답 지연"),{code:"LIST_TIMEOUT"}));
   controller?.abort();
  },ms);
 })]).finally(()=>clearTimeout(timeout));
}

export async function loadPagedRows(makeQuery){
 const rows=[], size=500;
 for(let offset=0;;offset+=size){
  const response=await withListTimeout(makeQuery().range(offset,offset+size-1));
  if(response.error)throw response.error;
  if(!Array.isArray(response.data))throw new Error("목록 응답을 확인하지 못했습니다.");
  rows.push(...response.data);
  if(response.data.length<size)return rows;
 }
}

export function readMessage(error,online=true){
 if(!online)return "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
 if(error?.code==="LIST_TIMEOUT")return "응답이 늦어지고 있습니다. 잠시 후 다시 시도해 주세요.";
 if(["42501","PGRST301","PGRST303"].includes(error?.code))return "접근 권한과 로그인 상태를 확인해 주세요.";
 if(/fetch|network|load failed/i.test(error?.message||""))return "서버에 연결하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.";
 return "내용을 불러오지 못했습니다. 다시 시도해 주세요.";
}

export function recentWithoutPins(recent,pins){
 return [...new Set(recent)].filter(k=>!pins.has(k)).slice(0,5);
}
