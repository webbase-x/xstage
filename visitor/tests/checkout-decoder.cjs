/* Real pinned jsQR decoder with synthetic QR pixel buffers; no camera or network. */
const assert=require("node:assert/strict"),// The repository is "type":"module", so require() cannot load the UMD bundle; evaluate it as CommonJS.
 jsQR=(()=>{const module={exports:{}};new Function("module","exports",require("node:fs").readFileSync(require("node:path").join(__dirname,"../assets/qr/jsqr-1.4.0.js"),"utf8"))(module,module.exports);return module.exports})(),fixtures=require("./checkout-qr-fixtures.json");
const org="00000000-0000-4000-8000-000000000001";
const expected={url:"https://webbase-x.github.io/xstage/visitor/#checkout=EEEEEE2222&org="+org,legacy:"EEEEEE2222",foreign:"https://webbase-x.github.io/xstage/visitor/#checkout=EEEEEE2222&org=00000000-0000-4000-8000-000000000002"};
for(const [kind,matrix] of Object.entries(fixtures)){
 for(const size of [4,8]){
  const n=matrix.length,w=n*size+64,h=w+16,data=new Uint8ClampedArray(w*h*4);data.fill(255);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix[y][x]==="1")for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++){const p=((y*size+32+dy)*w+x*size+32+dx)*4;data[p]=data[p+1]=data[p+2]=0}
  const result=jsQR(data,w,h,{inversionAttempts:"dontInvert"});assert.equal(result?.data,expected[kind],kind+" size "+size)
 }
}
console.log("PASS: shipped local jsQR decodes URL, legacy and foreign-tenant QR images at two scales");
