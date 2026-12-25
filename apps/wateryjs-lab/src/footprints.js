// A shared root test for permanent shoreline clumps, authored colonies
// and camera-local herbs. Index footprints, not the whole survey polygon.
// Include the largest permitted root clearance so a query reads one cell.
const key=(x,z)=>x*65536+z;
const border=.28;
export function rockFootprints(){
 const cells=new Map();
 let count=0;
 function add(x,z,radius){
   const reach=radius+border,stone={x,z,radius};
   for(let j=Math.floor(z-reach);j<=z+reach;j++)for(let i=Math.floor(x-reach);i<=x+reach;i++){
     const id=key(i,j),bucket=cells.get(id);
     if(bucket)bucket.push(stone);else cells.set(id,[stone]);
   }
   count++;
 }
 function occupied(x,z,padding=0){
   if(padding<0||padding>border)throw new RangeError('Root clearance outside rock grid');
   const row=cells.get(key(Math.floor(x),Math.floor(z)));
   if(row)for(const p of row)if((x-p.x)**2+(z-p.z)**2<(p.radius+padding)**2)return true;
   return false;
 }
 return {add,occupied,get count(){return count}};
}
