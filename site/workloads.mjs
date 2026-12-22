// Illustrative task shapes, not provider statistics. Calls are per task (per hour for code).
export const tasks={
 code:{unit:'开发小时',daily:'每天开发',amount:6,levels:[
   // TraceLab table 11 groups by step trigger. Task mapping and sizes are scenarios.
   ['交互小改',12,8000,350,84.4],['功能开发',40,48000,800,95.7],['跨文件调试',80,96000,1600,97.5]]},
 chat:{unit:'段对话',daily:'每天对话',amount:5,levels:[
   ['快速问答',1,600,240,0],['多轮讨论',6,1800,450,20],['长上下文',16,6000,750,55]]},
 write:{unit:'篇',daily:'每天写作',amount:3,levels:[
   ['短文润色',1,1200,650,5],['起草与修改',3,3000,1800,20],['长文精修',6,11000,3200,50]]},
 agent:{unit:'项',daily:'每天自动化任务',amount:8,levels:[
   ['单步处理',1,1800,400,10],['多步工作流',15,8000,1200,50],['长链执行',50,15000,1700,75]]},
 research:{unit:'个课题',daily:'每天调研',amount:2,levels:[
   ['快速查证',3,2500,500,5],['多源比对',12,8000,1200,30],['深度研究',36,20000,2000,60]]},
 review:{unit:'份',daily:'每天校对文档',amount:6,levels:[
   ['错字检查',1,3500,500,5],['分段校对',8,6500,900,35],['反复核校',30,13000,1300,70]]},
 ocr:{levels:[
   ['简短票据',700,300,450,100,0,5],['书页转写',1100,800,900,150,5,15],['密集表格',2500,1600,1800,650,10,25]]}
}

export function profile(scene,pace=2){
 const task=tasks[scene]
 if(!task||!pace)return {pace:0}
 const [,a,b,c,d,e,f]=task.levels[pace-1]
 if(scene==='ocr')return {pace,scanIn:a,scanOut:b,readIn:c,readOut:d,scanCache:e,readCache:f}
 return {pace,asks:task.amount,calls:a,input:b,output:c,cache:d,...(scene==='code'?{hours:task.amount}:{})}
}
export function changeLevel(s,pace){
 const next=profile(s.scene,pace)
 if(s.scene==='code')Object.assign(next,{asks:s.hours,hours:s.hours})
 else if(next.asks&&s.pace)next.asks=s.asks
 return next
}
