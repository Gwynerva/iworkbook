export type ImageAlignment='left'|'center'|'right'
export function imageSize(width:number,ratio:number,available:number){
  if(!Number.isFinite(width)||!Number.isFinite(ratio)||ratio<=0||!Number.isFinite(available)||available<=0)return
  const max=Math.max(1,Math.floor(available)),w=Math.min(max,Math.max(Math.min(32,max),Math.round(width)))
  return {width:w,height:Math.max(1,Math.round(w/ratio))}
}
/** Work from the original gesture, with one conversion from screen to content pixels. */
export function draggedImageWidth(start:{width:number;ratio:number;scale:number;alignment:ImageAlignment;side:-1|1},dx:number,dy:number){
  const horizontal=start.alignment==='center'?2*start.side:start.alignment==='left'?(start.side===1?1:0):(start.side===-1?-1:0)
  const x=dx*horizontal/start.scale,y=dy*start.ratio/start.scale
  return start.width+(Math.abs(x)>=Math.abs(y)?x:y)
}
