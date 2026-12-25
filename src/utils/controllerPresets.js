const {getControlSize, constrainControl} = require('./controllerLayout');
const presets = [
  {id:'classic', title:'Classic Xbox', description:'Traditional controller arrangement'},
  {id:'steam', title:'Steam-inspired', description:'Balanced touchscreen layout'},
  {id:'minimal', title:'Minimal', description:'Fewer visible controls'},
  {id:'shooter', title:'Shooter', description:'Larger triggers and aiming stick'},
  {id:'large', title:'Large controls', description:'Larger touch targets'},
];
const positions = {
 LeftTrigger:[.03,.08], RightTrigger:[.97,.08], LeftShoulder:[.03,.27], RightShoulder:[.97,.27],
 A:[.94,.92], B:[.99,.70], X:[.86,.70], Y:[.94,.48],
 LeftThumb:[.25,.95], RightThumb:[.72,.95], View:[.40,.08], Nexus:[.50,.08], Menu:[.60,.08],
 Dpad:[.04,.95], LeftStick:[.22,.55], RightStick:[.73,.58],
};
function makePreset(id, bounds) {
 if (!presets.some(p=>p.id===id)) throw Error('Unknown preset');
 if (!Number.isFinite(bounds.width)||!Number.isFinite(bounds.height)||bounds.width<=0||bounds.height<=0) throw Error('Invalid canvas');
 return Object.entries(positions).map(([name, point])=>{
   const stick=name.endsWith('Stick'), dpad=name==='Dpad';
   let [x,y]=point, scale=1, opacity=1, show=true;
   if(id==='steam'||id==='minimal'||id==='shooter') {
     if(name==='LeftStick') [x,y]=[.06,.72];
     if(dpad) [x,y]=[.25,.42];
     if(name==='RightStick') [x,y]=[.70,.72];
   }
   if(id==='minimal') {show=!['Dpad','LeftThumb','RightThumb','Nexus','View'].includes(name); opacity=.65; if(stick) scale=.8;}
   if(id==='shooter') {if(name==='RightStick') scale=1.3; if(name.endsWith('Trigger')) scale=1.4;}
   if(id==='large') scale=stick?1.25:dpad?1.1:1.3;
   const b={name,scale,opacity,show,...(dpad?{width:100,height:100}:{})};
   const size=getControlSize(b);
   return constrainControl({...b,x:x*Math.max(0,bounds.width-size.width),y:y*Math.max(0,bounds.height-size.height)},bounds);
 });
}
module.exports={presets,makePreset};
