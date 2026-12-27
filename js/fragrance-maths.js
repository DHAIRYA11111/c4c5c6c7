export function calculateFragranceLoad(weight,load,basis='wax'){
 if(!Number.isFinite(weight)||weight<=0||!Number.isFinite(load)||load<0||load>100||!['wax','total'].includes(basis))throw new Error('Enter a positive weight and a percentage between 0 and 100.');
 const wax=basis==='wax'?weight:weight/(1+load/100),oil=wax*load/100,total=wax+oil;
 return {wax,oil,total,finishedPercent:oil/total*100};
}
