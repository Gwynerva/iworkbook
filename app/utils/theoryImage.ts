import Image from '@tiptap/extension-image'
import type {Editor,NodeViewRenderer} from '@tiptap/core'
import {closeHistory} from '@tiptap/pm/history'
import {NodeSelection} from '@tiptap/pm/state'
import {imageSize,draggedImageWidth,type ImageAlignment} from '#shared/imageSizing'

function metrics(element:HTMLElement){
  let parent=element.parentElement!
  while(parent.parentElement&&getComputedStyle(parent).display.startsWith('inline'))parent=parent.parentElement
  const style=getComputedStyle(parent),rect=parent.getBoundingClientRect()
  return {parent,available:parent.clientWidth-parseFloat(style.paddingLeft||'0')-parseFloat(style.paddingRight||'0'),scale:rect.width/(parent.offsetWidth||rect.width||1),alignment:(style.textAlign==='center'?'center':style.textAlign==='right'||style.textAlign==='end'?'right':'left') as ImageAlignment}
}
function commit(editor:Editor,pos:number,width:number,height:number){
  const node=editor.state.doc.nodeAt(pos)
  if(node?.type.name!=='image'||node.attrs.width===width&&node.attrs.height===height)return
  const tr=closeHistory(editor.state.tr).setNodeMarkup(pos,undefined,{...node.attrs,width,height})
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)))
}
export function selectedImageSize(editor:Editor){
  const pos=editor.state.selection.from,node=editor.state.doc.nodeAt(pos)
  if(!editor.isActive('image')||node?.type.name!=='image')return
  const root=editor.view.nodeDOM(pos) as HTMLElement|null,img=root?.querySelector('img')
  if(!root||!img?.naturalWidth||!img.naturalHeight)return
  const m=metrics(root)
  return {pos,ratio:img.naturalWidth/img.naturalHeight,width:Math.round(root.getBoundingClientRect().width/m.scale),max:Math.floor(m.available)}
}
export function setSelectedImageWidth(editor:Editor,width:number){
  const selected=selectedImageSize(editor)
  if(!selected)return false
  const size=imageSize(width,selected.ratio,selected.max)
  if(!size)return false
  commit(editor,selected.pos,size.width,size.height)
  return true
}

// Одно наблюдение за предками всех изображений: выравнивание абзаца и масштаб (zoom) меняются их атрибутами style/class.
// Изменение предка проверяет геометрию только изображений внутри него — по разу на пачку изменений.
const geometry=new Map<HTMLElement,()=>void>()
let ancestors:MutationObserver|undefined
function observeAncestors(dom:HTMLElement){for(let p=dom.parentElement;p;p=p.parentElement)ancestors!.observe(p,{attributes:true,attributeFilter:['style','class']})}
function watchGeometry(dom:HTMLElement,check:()=>void){
  ancestors??=new MutationObserver(records=>{
    const targets=new Set(records.map(r=>r.target))
    for(const [el,fn] of geometry)for(const t of targets)if(t!==el&&t.contains(el)){fn();break}
  })
  geometry.set(dom,check);observeAncestors(dom)
}
function unwatchGeometry(dom:HTMLElement){
  if(!geometry.delete(dom))return
  ancestors?.disconnect()
  if(!geometry.size){ancestors=undefined;return}
  for(const el of geometry.keys())if(el.isConnected)observeAncestors(el)
}

const imageView:NodeViewRenderer=({node:initial,getPos,editor})=>{
  let node=initial,destroyed=false
  const dom=document.createElement('span'),img=document.createElement('img')
  dom.className='theory-image';dom.contentEditable='false';dom.dataset.imageNode=''
  img.draggable=false;dom.append(img)
  type Gesture={pointer:number;handle:HTMLButtonElement;x:number;y:number;width:number;ratio:number;scale:number;alignment:ImageAlignment;side:-1|1;available:number;size:{width:number;height:number}}
  let gesture:Gesture|undefined
  const handles:HTMLButtonElement[]=[]
  function render(){
    if(img.getAttribute('src')!==(node.attrs.src||''))img.src=node.attrs.src||''
    img.alt=node.attrs.alt||''
    for(const attribute of ['width','height']){const value=Number(node.attrs[attribute]);if(Number.isFinite(value)&&value>0)img.setAttribute(attribute,String(Math.round(value)));else img.removeAttribute(attribute)}
    if(node.attrs.title)img.title=node.attrs.title;else img.removeAttribute('title')
    const width=Number(node.attrs.width)
    dom.style.width=Number.isFinite(width)&&width>0?`${width}px`:img.naturalWidth?`${img.naturalWidth}px`:''
    dom.style.maxWidth='100%'
    if(dom.parentElement)dom.dataset.imageAlign=metrics(dom).alignment
  }
  function stop(commitSize=false){
    const old=gesture;if(!old)return
    gesture=undefined;dom.removeAttribute('data-resizing')
    if(old.handle.hasPointerCapture(old.pointer))old.handle.releasePointerCapture(old.pointer)
    render()
    if(commitSize&&!destroyed&&old.size.width!==Math.round(old.width)){const pos=getPos();if(pos!==undefined)commit(editor,pos,old.size.width,old.size.height)}
  }
  function cancel(){stop()}
  function key(event:KeyboardEvent){if(event.key==='Escape'&&gesture){event.preventDefault();event.stopPropagation();cancel()}}
  function checkGeometry(){
    if(destroyed||!dom.parentElement)return
    const m=metrics(dom);dom.dataset.imageAlign=m.alignment
    dom.dispatchEvent(new CustomEvent('image-layout',{bubbles:true}))
    if(!gesture)return
    if(m.alignment!==gesture.alignment||Math.abs(m.available-gesture.available)>.5||Math.abs(m.scale-gesture.scale)>.001)cancel()
  }
  for(const side of [-1,1] as const){
    const handle=document.createElement('button');handle.type='button';handle.className=`image-resize-handle image-resize-${side<0?'left':'right'}`
    handle.setAttribute('aria-label',side<0?'Изменить размер изображения за левый угол':'Изменить размер изображения за правый угол');handle.title='Изменить размер с сохранением пропорций'
    handle.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||!editor.isEditable||!img.naturalWidth||!img.naturalHeight)return
      event.preventDefault();event.stopPropagation();cancel()
      const pos=getPos();if(pos===undefined)return
      editor.commands.setNodeSelection(pos)
      const m=metrics(dom),width=dom.getBoundingClientRect().width/m.scale,ratio=img.naturalWidth/img.naturalHeight
      gesture={pointer:event.pointerId,handle,x:event.clientX,y:event.clientY,width,ratio,scale:m.scale,alignment:m.alignment,side,available:m.available,size:{width:Math.round(width),height:Math.round(width/ratio)}}
      handle.setPointerCapture(event.pointerId);dom.dataset.resizing='true'
    })
    handle.addEventListener('pointermove',event=>{
      if(!gesture||gesture.pointer!==event.pointerId)return
      event.preventDefault();checkGeometry();if(!gesture)return
      const width=draggedImageWidth(gesture,event.clientX-gesture.x,event.clientY-gesture.y),size=imageSize(width,gesture.ratio,gesture.available)
      if(size){gesture.size=size;dom.style.width=`${size.width}px`}
    })
    handle.addEventListener('pointerup',event=>{if(gesture?.pointer===event.pointerId){event.preventDefault();event.stopPropagation();stop(true)}})
    const cancelPointer=(event:PointerEvent)=>{if(gesture?.pointer===event.pointerId)cancel()}
    handle.addEventListener('pointercancel',cancelPointer);handle.addEventListener('lostpointercapture',cancelPointer)
    handle.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return
      event.preventDefault();event.stopPropagation();const pos=getPos();if(pos===undefined)return
      editor.commands.setNodeSelection(pos);const current=selectedImageSize(editor);if(current)setSelectedImageWidth(editor,current.width+(['ArrowLeft','ArrowDown'].includes(event.key)?-1:1)*(event.shiftKey?1:8))
    })
    handles.push(handle);dom.append(handle)
  }
  function loaded(){if(!gesture)render();dom.dispatchEvent(new CustomEvent('image-layout',{bubbles:true}))}
  img.addEventListener('load',loaded);render()
  const observer=new ResizeObserver(checkGeometry)
  // The paragraph owns alignment; this inline wrapper adds only sizing and handles.
  const observe=()=>{if(!destroyed&&dom.parentElement)observer.observe(metrics(dom).parent)}
  queueMicrotask(observe)
  queueMicrotask(()=>{if(!destroyed)watchGeometry(dom,checkGeometry)})
  window.addEventListener('blur',cancel);window.addEventListener('resize',cancel);document.addEventListener('keydown',key,true)
  window.visualViewport?.addEventListener('resize',cancel)
  return {
    dom,
    update(next){if(next.type!==node.type)return false;cancel();node=next;render();return true},
    selectNode(){dom.classList.add('is-selected')},
    deselectNode(){cancel();dom.classList.remove('is-selected')},
    stopEvent(event){return (event.target as Element).closest?.('.image-resize-handle')!==null},
    ignoreMutation(){return true},
    destroy(){destroyed=true;cancel();observer.disconnect();unwatchGeometry(dom);img.removeEventListener('load',loaded);window.removeEventListener('blur',cancel);window.removeEventListener('resize',cancel);document.removeEventListener('keydown',key,true);window.visualViewport?.removeEventListener('resize',cancel)},
  }
}

export const TheoryImage=Image.extend({addNodeView(){return imageView}})
