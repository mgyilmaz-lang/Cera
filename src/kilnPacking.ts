export type ProductSpec = { id: number; name: string; clayIndex: number; shape: 'Silindir' | 'Kare' | 'Dikdörtgen' | 'Kase / Kupa'; height: number; width: number; depth: number; diameter: number; wallThickness: number; pieces: number; bodyType: string };
export function packKiln(kilnProducts:ProductSpec[], shelfSize:number, kiln:{height:number;diameter:number;shelfDiameter:number}, kilnEdgeClearance:number, baseClearance:number, topClearance:number, shelfThickness:number, gapCandidates:number[]) {
    type Item = { productId:number; productName:string; shape:ProductSpec['shape']; w:number; h:number; vertical:number; index:number };
    type Placement = { productId:number; productName:string; shape:ProductSpec['shape']; x:number; y:number; w:number; h:number; rotated:boolean };
    type ShelfPlan = { level:number; heightUsed:number; recommendedSpacing:number; placements:Placement[]; utilization:number; emptyArea:number; filledArea:number };
    type LoadPlan = { name:string; shelves:ShelfPlan[]; placedCount:number; unplaced:number; utilization:number; totalLevels:number; recommendedSpacing:number; safety:number; emptyArea:number; shelfDiameter:number; gap:number; counts:Record<string,number>; totalPieces:number; mixedShelfCount:number };

    const shelfDiameter = Math.max(0, Math.min(shelfSize, kiln.shelfDiameter, kiln.diameter-kilnEdgeClearance*2));
    const R=shelfDiameter/2;
    const clearance=8;
    const usableHeight=Math.max(0,kiln.height-baseClearance-topClearance);
    const step=2;
    const isRect=(s:ProductSpec['shape']) => s==='Dikdörtgen'||s==='Kare';

    const makeItems=(sourceProducts:ProductSpec[]):Item[] => sourceProducts.flatMap(p =>
      Array.from({length:Math.max(0,Math.min(p.pieces,200))},(_,i)=>({
        productId:p.id, productName:p.name+' #'+(i+1), shape:p.shape,
        w:Math.max(20,isRect(p.shape)?p.width:p.diameter),
        h:Math.max(20,p.shape==='Dikdörtgen'?p.depth:isRect(p.shape)?p.width:p.diameter),
        vertical:Math.max(20,p.height), index:i
      }))
    );

    const rectInsideCircle=(x:number,y:number,w:number,h:number) =>
      [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].every(([px,py])=>Math.hypot(px-R,py-R)<=R-clearance);
    const circleInsideCircle=(x:number,y:number,d:number) =>
      Math.hypot(x+d/2-R,y+d/2-R)+d/2<=R-clearance;

    const overlaps=(a:Placement,b:Placement) => {
      if(!isRect(a.shape)&&!isRect(b.shape))
        return Math.hypot(a.x+a.w/2-b.x-b.w/2,a.y+a.h/2-b.y-b.h/2)<a.w/2+b.w/2+clearance;
      if(isRect(a.shape)&&isRect(b.shape))
        return a.x<b.x+b.w+clearance&&a.x+a.w+clearance>b.x&&a.y<b.y+b.h+clearance&&a.y+a.h+clearance>b.y;
      const circle=isRect(a.shape)?b:a, rect=isRect(a.shape)?a:b;
      const cx=circle.x+circle.w/2,cy=circle.y+circle.h/2;
      const nx=Math.max(rect.x,Math.min(cx,rect.x+rect.w)),ny=Math.max(rect.y,Math.min(cy,rect.y+rect.h));
      return Math.hypot(cx-nx,cy-ny)<circle.w/2+clearance;
    };

    const buildPlan=(sourceProducts:ProductSpec[],name:string,mode:'areaDesc'|'areaAsc'|'sideDesc'|'widthDesc'|'heightDesc'|'perimeterDesc'|'alternating'|'alternatingReverse',gap:number):LoadPlan => {
      const items=makeItems(sourceProducts);
      let sorted:Item[];
      if((mode==='alternating'||mode==='alternatingReverse') && sourceProducts.length>1){
        // Karma yerleşimde farklı başlangıç sıralarını da deniyoruz. Böylece
        // Ürün 1'in ilk hamlesi Ürün 2'nin kullanabileceği cebi gereksiz yere kapatmaz.
        const queues=sourceProducts.map(p=>items.filter(x=>x.productId===p.id).sort((a,b)=>
          (b.w*b.h)-(a.w*a.h)
        ));
        if(mode==='alternatingReverse') queues.reverse();
        sorted=[];
        let active=true;
        while(active){
          active=false;
          for(const q of queues){
            const item=q.shift();
            if(item){sorted.push(item);active=true;}
          }
        }
      } else {
        sorted=[...items].sort((a,b)=>{
          const aa=a.w*a.h,bb=b.w*b.h;
          if(mode==='areaAsc') return aa-bb;
          if(mode==='sideDesc') return Math.max(b.w,b.h)-Math.max(a.w,a.h)||bb-aa;
          if(mode==='widthDesc') return b.w-a.w||bb-aa;
          if(mode==='heightDesc') return b.h-a.h||bb-aa;
          if(mode==='perimeterDesc') return (b.w+b.h)-(a.w+a.h)||bb-aa;
          return bb-aa;
        });
      }
      const shelves:ShelfPlan[]=[];
      const scanStep=4;

      const gapToPlacement=(p:Placement,q:Placement)=>{
        if(isRect(p.shape)&&isRect(q.shape)){
          const dx=Math.max(0,Math.max(q.x-(p.x+p.w),p.x-(q.x+q.w)));
          const dy=Math.max(0,Math.max(q.y-(p.y+p.h),p.y-(q.y+q.h)));
          return Math.hypot(dx,dy);
        }
        if(!isRect(p.shape)&&!isRect(q.shape)){
          return Math.max(0,Math.hypot(p.x+p.w/2-(q.x+q.w/2),p.y+p.h/2-(q.y+q.h/2))-p.w/2-q.w/2);
        }
        const circle=isRect(p.shape)?q:p;
        const rect=isRect(p.shape)?p:q;
        const cx=circle.x+circle.w/2,cy=circle.y+circle.h/2;
        const nx=Math.max(rect.x,Math.min(cx,rect.x+rect.w));
        const ny=Math.max(rect.y,Math.min(cy,rect.y+rect.h));
        return Math.max(0,Math.hypot(cx-nx,cy-ny)-circle.w/2);
      };

      const tryPlace=(shelf:ShelfPlan,item:Item) => {
        const options=item.shape==='Dikdörtgen'&&item.w!==item.h
          ? [{w:item.w,h:item.h,rotated:false},{w:item.h,h:item.w,rotated:true}]
          : [{w:item.w,h:item.h,rotated:false}];
        let best:{p:Placement;score:number}|null=null;

        for(const o of options){
          if(o.w+2*clearance>shelfDiameter||o.h+2*clearance>shelfDiameter) continue;

          const candidates=new Set<string>();
          const addCandidate=(x:number,y:number)=>{
            const sx=x;
            const sy=y;
            if(sx>=0&&sy>=0&&sx+o.w<=shelfDiameter&&sy+o.h<=shelfDiameter) candidates.add(sx+'|'+sy);
          };

          // Tüm raf yüzeyini tarıyoruz. Böylece kenarlardaki ve ürünlerin arasında
          // kalan cepler de değerlendirilir. Ek olarak mevcut ürünlerin tam komşuluğu
          // ayrıca denenir, böylece 8 mm güvenlik boşluğu korunarak sıkı paketleme yapılır.
          for(let y=clearance;y<=shelfDiameter-o.h-clearance;y+=scanStep){
            for(let x=clearance;x<=shelfDiameter-o.w-clearance;x+=scanStep) addCandidate(x,y);
          }
          addCandidate(R-o.w/2,R-o.h/2);
          addCandidate(clearance,clearance);
          addCandidate(shelfDiameter-o.w-clearance,shelfDiameter-o.h-clearance);

          for(const q of shelf.placements){
            addCandidate(q.x+q.w+clearance,q.y);
            addCandidate(q.x-o.w-clearance,q.y);
            addCandidate(q.x,q.y+q.h+clearance);
            addCandidate(q.x,q.y-o.h-clearance);
            addCandidate(q.x+q.w+clearance,q.y+q.h+clearance);
          }

          for(const key of candidates){
            const [x,y]=key.split('|').map(Number);
            const inside=isRect(item.shape)?rectInsideCircle(x,y,o.w,o.h):circleInsideCircle(x,y,o.w);
            if(!inside) continue;
            const p:Placement={productId:item.productId,productName:item.productName,shape:item.shape,x,y,w:o.w,h:o.h,rotated:o.rotated};
            if(shelf.placements.some(q=>overlaps(q,p))) continue;

            // En yakın kenara/ürüne yaklaşan aday, boş cepleri doldurmaya öncelik alır.
            // Ancak merkezden aşırı uzaklaşmayı engellemek için küçük bir merkez cezası vardır.
            const boundaryGap=Math.min(x,y,shelfDiameter-(x+o.w),shelfDiameter-(y+o.h));
            let nearestGap=boundaryGap;
            for(const q of shelf.placements) nearestGap=Math.min(nearestGap,gapToPlacement(p,q));
            const compactness=1/(nearestGap+1);
            const centerDist=Math.hypot(x+o.w/2-R,y+o.h/2-R);
            // Bir adayın yalnızca tek komşuya değil, kaç komşuya ve raf sınırına
            // temas ettiğini de puanlıyoruz. Böylece oluşan boşlukların parçalanması azalır.
            const boundaryContacts=[
              Math.abs(x-clearance)<scanStep,
              Math.abs(y-clearance)<scanStep,
              Math.abs((shelfDiameter-(x+o.w))-clearance)<scanStep,
              Math.abs((shelfDiameter-(y+o.h))-clearance)<scanStep
            ].filter(Boolean).length;
            const neighborContacts=shelf.placements.filter(q=>gapToPlacement(p,q)<=scanStep+1).length;
            const contactScore=boundaryContacts*2+neighborContacts*3;
            const edgePenalty=Math.max(0,Math.min(x,y,shelfDiameter-(x+o.w),shelfDiameter-(y+o.h))-clearance);
            const score=contactScore*5000+compactness*100000-edgePenalty*180-centerDist*0.08;
            if(!best||score>best.score) best={p,score};
          }
        }

        if(!best) return false;
        shelf.placements.push(best.p);
        shelf.heightUsed=Math.max(shelf.heightUsed,item.vertical);
        return true;
      };

      for(const item of sorted){
        let placed=false;
        for(const shelf of shelves){
          const newHeight=Math.max(shelf.heightUsed,item.vertical);
          const total=shelves.reduce((sum,s,i)=>{const h=s===shelf?newHeight:s.heightUsed; return sum+(i===shelves.length-1?h:Math.max(gap,h+10));},0);
          if(total + shelves.length*shelfThickness > usableHeight) continue;
          if(tryPlace(shelf,item)){placed=true;break;}
        }
        if(placed) continue;

        const total=shelves.reduce((sum,s)=>sum+Math.max(gap,s.heightUsed+10),0)+item.vertical;
        if(total + (shelves.length+1)*shelfThickness > usableHeight) continue;

        const shelf:ShelfPlan={level:shelves.length+1,heightUsed:item.vertical,recommendedSpacing:Math.max(gap,item.vertical+10),placements:[],utilization:0,emptyArea:0,filledArea:0};
        if(tryPlace(shelf,item)) shelves.push(shelf);
      }

      // Yerleşim sonrası lokal repack: aynı raftaki ürünleri farklı sıralarda
      // yeniden paketleyerek ilk greedy çözümün oluşturduğu ölü cepleri azalt.
      const repackShelf = (source:ShelfPlan) => {
        const original=[...source.placements];
        if(original.length<3) return;
        const orders=[
          [...original].sort((a,b)=>(b.w*b.h)-(a.w*a.h)),
          [...original].sort((a,b)=>(a.w*a.h)-(b.w*b.h)),
          [...original].sort((a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h)),
          [...original].sort((a,b)=>(b.w+b.h)-(a.w+a.h))
        ];
        if(sourceProducts.length>1){
          orders.push([...original].sort((a,b)=>a.productId-b.productId));
          orders.push([...original].sort((a,b)=>b.productId-a.productId));
        }
        const scoreShelf=(s:ShelfPlan) => {
          const area=s.placements.reduce((sum,p)=>sum+(isRect(p.shape)?p.w*p.h:Math.PI*(p.w/2)*(p.h/2)),0);
          // Aynı adet korunurken kenara/komşuya daha kompakt düzeni tercih et.
          let gapSum=0;
          for(let i=0;i<s.placements.length;i++){
            let nearest=shelfDiameter;
            for(let j=0;j<s.placements.length;j++) if(i!==j) nearest=Math.min(nearest,gapToPlacement(s.placements[i],s.placements[j]));
            gapSum+=nearest;
          }
          return area*1000-gapSum*10;
        };
        let best:ShelfPlan|null=null;
        for(const order of orders){
          const trial:ShelfPlan={level:source.level,heightUsed:0,recommendedSpacing:source.recommendedSpacing,placements:[],utilization:0,emptyArea:0,filledArea:0};
          for(const old of order){
            const item:Item={
              productId:old.productId,productName:old.productName,shape:old.shape,
              w:old.w,h:old.h,vertical:source.heightUsed,index:0
            };
            tryPlace(trial,item);
          }
          if(trial.placements.length!==original.length) continue;
          trial.heightUsed=source.heightUsed;
          if(!best||scoreShelf(trial)>scoreShelf(best)) best=trial;
        }
        if(best) source.placements=best.placements;
      };

      shelves.forEach(repackShelf);
      shelves.forEach(s=>{
        s.recommendedSpacing=Math.max(gap,s.heightUsed+10);
        s.filledArea=s.placements.reduce((sum,p)=>sum+(isRect(p.shape)?p.w*p.h:Math.PI*(p.w/2)*(p.h/2)),0);
        s.emptyArea=Math.max(0,Math.PI*R*R-s.filledArea);
        s.utilization=Math.min(100,Math.round(s.filledArea/(Math.PI*R*R)*100));
      });
      const placedCount=shelves.reduce((n,s)=>n+s.placements.length,0);
      const counts:Record<string,number>={};
      shelves.flatMap(s=>s.placements).forEach(p=>{counts[p.productId]=(counts[p.productId]||0)+1;});
      const totalArea=shelves.reduce((n,s)=>n+s.filledArea,0);
      return {
        name,shelves,placedCount,unplaced:items.length-placedCount,
        utilization:shelves.length?Math.round(totalArea/(shelves.length*Math.PI*R*R)*100):0,
        totalLevels:shelves.length,
        recommendedSpacing:shelves.length?Math.max(...shelves.map(s=>s.recommendedSpacing)):0,
        safety:clearance,emptyArea:shelves.reduce((n,s)=>n+s.emptyArea,0),
        shelfDiameter,gap,counts,totalPieces:items.length,
        mixedShelfCount:shelves.filter(s=>new Set(s.placements.map(p=>p.productId)).size>1).length
      };
    };

    const chooseBest=(source:ProductSpec[],name:string)=>{
      const modes:['areaDesc','areaAsc','sideDesc','widthDesc','heightDesc','perimeterDesc','alternating','alternatingReverse']=['areaDesc','areaAsc','sideDesc','widthDesc','heightDesc','perimeterDesc','alternating','alternatingReverse'];
      const all:LoadPlan[]=[];
      for(const gap of gapCandidates) for(const mode of modes) all.push(buildPlan(source,name,mode,gap));
      const better=(a:LoadPlan,b:LoadPlan)=>{
        // Öncelik: tüm ürünleri sığdır, sonra raf yüzeyini daha verimli doldur.
        // Raf sayısı ve karma kullanım bundan sonra tie-break olarak değerlendirilir.
        const mixedPriority=source.length>1 ? (b.mixedShelfCount-a.mixedShelfCount) : 0;
        return a.unplaced-b.unplaced ||
          b.utilization-a.utilization ||
          a.totalLevels-b.totalLevels ||
          mixedPriority ||
          a.emptyArea-b.emptyArea;
      };
      const recommended=all.length?all.reduce((best,p)=>better(p,best)<0?p:best):buildPlan(source,name,'areaDesc',gapCandidates[0]);
      return {recommended,all};
    };

    return [
      chooseBest(kilnProducts.slice(0,1),'Ürün 1 Yerleşimi'),
      chooseBest(kilnProducts.slice(1,2),'Ürün 2 Yerleşimi'),
      chooseBest(kilnProducts,'Karma Yerleşim · Ürün 1 + Ürün 2')
    ];
}
