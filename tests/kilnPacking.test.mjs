import {test} from 'node:test';
import assert from 'node:assert/strict';
import {packKiln} from '../src/kilnPacking.ts';
const p=(id,d,height,pieces,shape='Silindir')=>({id,name:'P'+id,diameter:d,width:d,depth:d,height,pieces,shape,clayIndex:0,wallThickness:4,bodyType:'Stoneware'});
const plan=(D,H,t,products)=>packKiln(products,D,{diameter:D+20,shelfDiameter:D,height:H},10,0,0,t,[110])[2].recommended;
test('vertical boundaries',()=>{for(const [H,n] of [[364,2],[365,3],[366,3]]) assert.equal(plan(100,H,15,[p(1,84,100,3)]).placedCount,n); assert.equal(plan(100,365,16,[p(1,84,100,3)]).placedCount,2);});
test('diameter boundaries',()=>{for(const [D,d,n] of [[500,484,1],[500,483,1],[500,485,0],[502,486,1],[502,487,0],[499,484,0]]) assert.equal(plan(D,115,15,[p(1,d,100,1)]).placedCount,n);});
test('mixed placement in either order',()=>{const products=[p(1,120,100,1,'Kare'),p(2,60,40,4)];for(const order of [products,[...products].reverse()]){const r=plan(300,115,15,order);assert.equal(r.placedCount,5);assert.equal(r.totalLevels,1);assert.equal(r.utilization,36);}});
