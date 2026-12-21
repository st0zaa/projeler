// WMO GRIB2 template 5.3: grouped integer packing with spatial differencing.
function decodeGFS(buffer) {
  const v=new DataView(buffer), byte=p=>v.getUint8(p), word=p=>v.getUint32(p), half=p=>v.getUint16(p);
  const signed=(x,bits)=>x>=2**(bits-1)?2**(bits-1)-x:x;
  let table,payload;
  for(let p=16;p+5<buffer.byteLength;){const size=word(p),section=byte(p+4);
    if(size<5||p+size>buffer.byteLength)throw Error('GRIB boyutu');
    if(section===3 && (word(p+30)!==360||word(p+34)!==181||byte(p+71)!==0))throw Error('Izgara');
    if(section===5)table=p;if(section===6&&byte(p+5)!==255)throw Error('Eksik hücreler');
    if(section===7){payload=p+5;break}p+=size;
  }
  const t=table;if(!payload||half(t+9)!==3||byte(t+22)!==0)throw Error('GRIB türü');
  const count=word(t+5),groups=word(t+31),order=byte(t+47),extra=byte(t+48);
  if(count!==65160||groups>count||![1,2].includes(order))throw Error('Izgara boyutu');
  let bit=payload*8;
  function read(n){let x=0;while(n){const k=Math.min(n,8-bit%8);x=x*2**k+((byte(bit>>3)>>(8-bit%8-k))&((1<<k)-1));bit+=k;n-=k}return x}
  const align=()=>{bit=Math.ceil(bit/8)*8};
  const initial=Array.from({length:order},()=>read(extra*8)),min=signed(read(extra*8),extra*8);
  const refs=Array.from({length:groups},()=>read(byte(t+19)));align();
  const widths=refs.map(()=>byte(t+35)+read(byte(t+36)));align();
  const lengths=refs.map(()=>word(t+37)+byte(t+41)*read(byte(t+46)));align();lengths[groups-1]=word(t+42);
  const out=new Float64Array(count);let i=0;
  for(let j=0;j<groups;j++)for(let k=0;k<lengths[j];k++,i++){
    const diff=refs[j]+read(widths[j])+min;
    out[i]=i<order?initial[i]:order===1?out[i-1]+diff:2*out[i-1]-out[i-2]+diff;
  }
  if(i!==count)throw Error('Eksik tahmin');
  const ref=v.getFloat32(t+11),scale=2**signed(half(t+15),16),decimal=10**(-signed(half(t+17),16));
  return out.map(x=>(ref+x*scale)*decimal);
}
async function latestGrid() {
 const now=Date.now(),six=21600000,cycle=Math.floor((now-5*3600000)/six)*six;
 const date=new Date(cycle).toISOString(),day=date.slice(0,10).replaceAll('-',''),hour=date.slice(11,13),lead=Math.max(3,Math.round((now-cycle)/10800000)*3);
 const object='gfs.'+day+'/'+hour+'/atmos/gfs.t'+hour+'z.pgrb2.1p00.f'+String(lead).padStart(3,'0');
 const base='https://storage.googleapis.com/download/storage/v1/b/global-forecast-system/o/'+encodeURIComponent(object);
 const signal=AbortSignal.timeout(35000);
 const idx=await fetch(base+'.idx?alt=media',{signal});if(!idx.ok)throw Error('Model dizini');
 const lines=(await idx.text()).trim().split('\n').map(s=>s.split(':'));
 const specs=[['TMP','2 m above ground'],['UGRD','10 m above ground'],['VGRD','10 m above ground'],['PRMSL','mean sea level'],['PRATE','surface'],['TCDC','entire atmosphere']];
 const fields=await Promise.all(specs.map(async ([variable,level])=>{
   const i=lines.findIndex(l=>l[3]===variable&&l[4]===level&&l[5]===lead+' hour fcst');if(i<0)throw Error('Eksik alan');
   const start=Number(lines[i][1]),end=Number(lines[i+1][1])-1;
   const r=await fetch(base+'?alt=media&amevar='+variable,{signal,headers:{Range:'bytes='+start+'-'+end}});
   if(r.status!==206)throw Error('Model verisi');return decodeGFS(await r.arrayBuffer());
 }));
 const [t,u,v,p,r,c]=fields;
 const quant=(a,f)=>Array.from(a,(x,i)=>Math.round(10*f(x,i)));
 return {origin:0,time:new Date(cycle+lead*3600000).toISOString(),fields:{temp:quant(t,x=>x-273.15),wind:quant(u,(x,i)=>Math.hypot(x,v[i])*3.6),pressure:quant(p,x=>x/100),rain:quant(r,x=>x*3600),cloud:quant(c,x=>x)}};
}
