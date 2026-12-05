import { applyHighlight } from '#shared/annotations'
import { blockDefinition } from '#shared/blocks/registry'
import type { BlockState, ClientMessage, CopyState, HighlightColor, ServerMessage, Participant, ViewportPosition, StudentSummary } from '#shared/types'
import type { Ref } from 'vue'
type Sample = {viewport:ViewportPosition}
export interface RoomClient {
  summaries:Ref<Record<string,StudentSummary>>;state:Ref<CopyState|null>;copyStates:Ref<Record<string,CopyState>>;revision:Ref<number>;participants:Ref<Participant[]>;connected:Ref<boolean>;
  /** Первое подключение / на связи / связь была и пропала дольше чем на 1,5 с. Плашку о переподключении показывают только при reconnecting */
  status:Ref<'connecting'|'online'|'reconnecting'>;
  /** Список участников уже пришёл: до этого присутствие неизвестно, а не «никого нет» */
  participantsKnown:Ref<boolean>;fatal:Ref<string>;lastError:Ref<string>
  send:(msg:ClientMessage & {copyId?:string})=>void
  answer:(blockId:string,key:string,value:unknown)=>void
  /** Отправить ответ через delay мс тишины; повторный ввод того же поля перезапускает ожидание */
  queueAnswer:(copyId:string|undefined,blockId:string,key:string,value:unknown,delay:number)=>void
  /** Закрасить маркером отрезок [from, to) (null — стереть): сразу на экране, на сервер — одним сообщением */
  highlight:(blockId:string,from:number,to:number,color:HighlightColor|null)=>void
  queueHighlight:(copyId:string|undefined,blockId:string,from:number,to:number,color:HighlightColor|null)=>void
  /** Начать упражнение заново: ответы стираются сразу на экране и на сервере */
  reset:(blockId:string)=>void
  /** Забыть неотправленные и неподтверждённые ответы блока */
  dropPending:(copyId:string|undefined,blockId:string)=>void
  requestPulse:()=>void
  samplePulse:(sample:()=>Sample)=>void
  registerSample:(id:string,sample:()=>Sample)=>void
  subscribe:(ids:string[])=>void
}

/** Сколько ждать паузы в наборе текста, прежде чем отправить поле */
export const TYPING_DELAY = 400
/** Сколько своё отправленное значение перекрывает пришедшее с сервера, пока не вернётся подтверждение */
const ECHO_WAIT = 4000

type Pending = { copyId?: string; blockId: string; key: string; value: unknown; timer?: ReturnType<typeof setTimeout>; sentAt?: number; fire: () => void }
type PendingMark = { copyId?: string; blockId: string; from: number; to: number; color: HighlightColor | null; sentAt: number }
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export function useRoom(params:{copy?:string;code?:string;workbook?:string}):RoomClient {
  const parent=params.copy ? inject<RoomClient|undefined>('workbookRoom',undefined) : undefined
  const state=ref<CopyState|null>(null)
  const copyStates=ref<Record<string,CopyState>>({})
  const summaries=ref<Record<string,StudentSummary>>({})
  const revision=ref(0),participants=ref<Participant[]>([]),connected=ref(false),fatal=ref(''),lastError=ref('')
  const status=ref<'connecting'|'online'|'reconnecting'>('connecting'),participantsKnown=ref(false)
  let wasOnline=false,lostTimer:ReturnType<typeof setTimeout>|undefined,errorTimer:ReturnType<typeof setTimeout>|undefined
  function answer(blockId:string,key:string,value:unknown) {
    const st=state.value,s=st?.states[blockId]
    // Поля общие для ученика и учителя; закрыты только после «Готово»
    if(!st||s?.done)return
    if(s){if(value===null)delete s.answers[key];else s.answers[key]=value;delete s.verdicts[key];delete s.expected[key]}
    const type=st.blocks.find(b=>b.id===blockId)?.type
    ;(parent??room).queueAnswer(params.copy,blockId,key,value,type&&blockDefinition(type).typing?TYPING_DELAY:0)
  }
  function highlight(blockId:string,from:number,to:number,color:HighlightColor|null) {
    const st=state.value,s=st?.states[blockId]
    if(!st||to<=from)return
    if(s)s.highlights=applyHighlight(s.highlights,from,to,color)
    ;(parent??room).queueHighlight(params.copy,blockId,from,to,color)
  }
  function reset(blockId:string) {
    const s=state.value?.states[blockId]
    if(!s)return
    ;(parent??room).dropPending(params.copy,blockId)
    Object.assign(s,{answers:{},verdicts:{},expected:{},started:false})
    send({t:'reset',blockId})
  }
  const outbox:(ClientMessage & {copyId?:string})[]=[]
  function send(msg:ClientMessage & {copyId?:string}) {
    if(parent){parent.send({...msg,copyId:params.copy});return}
    // Completion locks the fields on the server. Send the final keystroke first,
    // including when both messages are waiting in the offline outbox.
    if ((msg.t === 'done' || msg.t === 'hwDone') && msg.done) flushAnswers()
    if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(msg))
    else if(msg.t!=='pulse'&&msg.t!=='subscribe'){
      const last=outbox.at(-1)
      if(msg.t==='answer'&&last?.t==='answer'&&last.blockId===msg.blockId&&last.key===msg.key&&last.copyId===msg.copyId)outbox[outbox.length-1]=msg
      else outbox.push(msg)
    }
  }
  if(parent) {
    watch(()=>parent.copyStates.value[params.copy!],s=>{state.value=s||null},{immediate:true})
    // The parent owns the only socket and heartbeat in a teacher room.
    return {...parent,state,send,answer,highlight,reset,samplePulse:fn=>parent.registerSample(params.copy!,fn)}
  }

  // ---------- свои правки поверх состояния с сервера ----------
  // Пока поле ждёт отправки или подтверждения, пришедшее с сервера (более старое) значение его не перезаписывает:
  // иначе при быстром наборе эхо предыдущей буквы откатывало бы уже напечатанный текст.
  const pending=new Map<string,Pending>()
  function queueAnswer(copyId:string|undefined,blockId:string,key:string,value:unknown,delay:number) {
    const id=`${copyId??''}|${blockId}|${key}`
    clearTimeout(pending.get(id)?.timer)
    const p:Pending={copyId,blockId,key,value,fire:()=>{clearTimeout(p.timer);p.timer=undefined;p.sentAt=Date.now();send({t:'answer',blockId,key,value,...(copyId?{copyId}:{})})}}
    pending.set(id,p)
    if(delay>0)p.timer=setTimeout(p.fire,delay);else p.fire()
  }
  function flushAnswers(){for(const p of pending.values())if(p.timer)p.fire()}
  function dropPending(copyId:string|undefined,blockId:string) {
    for(const [id,p] of pending)if(p.blockId===blockId&&(p.copyId??'')===(copyId??'')){clearTimeout(p.timer);pending.delete(id)}
  }
  // Свои пометки маркером, ещё не подтверждённые сервером, — в порядке нанесения
  let marks:PendingMark[]=[]
  function queueHighlight(copyId:string|undefined,blockId:string,from:number,to:number,color:HighlightColor|null) {
    marks.push({copyId,blockId,from,to,color,sentAt:Date.now()})
    send({t:'highlight',blockId,from,to,color,...(copyId?{copyId}:{})})
  }
  function overlay(copyId:string,blockId:string,s:BlockState) {
    for(const [id,p] of pending) {
      if(p.blockId!==blockId||(p.copyId&&p.copyId!==copyId))continue
      if(!p.timer&&(same(s.answers[p.key],p.value)||Date.now()-(p.sentAt??0)>ECHO_WAIT)){pending.delete(id);continue}
      if(s.done){clearTimeout(p.timer);pending.delete(id);continue}
      if(p.value===null||p.value===undefined)delete s.answers[p.key];else s.answers[p.key]=p.value
    }
    marks=marks.filter(m=>{
      if(m.blockId!==blockId||(m.copyId&&m.copyId!==copyId))return true
      if(Date.now()-m.sentAt>ECHO_WAIT)return false
      // Пометка, которая ничего не меняет в пришедшем состоянии, сервером уже учтена
      const next=applyHighlight(s.highlights,m.from,m.to,m.color)
      if(same(next,s.highlights))return false
      s.highlights=next
      return true
    })
  }
  function overlayState(st:CopyState){for(const [blockId,s] of Object.entries(st.states))overlay(st.copy.id,blockId,s)}

  let ws:WebSocket|undefined,retry=0,stopped=false
  let timer:ReturnType<typeof setTimeout>|undefined,heartbeat:ReturnType<typeof setInterval>|undefined
  let sample:(()=>Sample)|undefined,lastInteraction=0
  let subscriptions:string[]=[]
  const samples=new Map<string,()=>Sample>()
  function connect(){
    const query=params.workbook?`workbook=${encodeURIComponent(params.workbook)}`:`code=${encodeURIComponent(params.code!)}`
    ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/_ws?${query}`)
    ws.onopen=()=>{connected.value=true;wasOnline=true;clearTimeout(lostTimer);status.value='online';retry=0;const now=Date.now();for(const p of pending.values())if(!p.timer)p.sentAt=now;for(const m of marks)m.sentAt=now;if(params.workbook)send({t:'subscribe',copies:subscriptions});for(const msg of outbox.splice(0))send(msg);pulse()}
    ws.onmessage=e=>{
      const m=JSON.parse(e.data) as ServerMessage
      if(m.t==='summaries')summaries.value=Object.fromEntries(m.summaries.map(s=>[s.id,s]))
      else if(m.t==='participants'){participants.value=m.participants;participantsKnown.value=true}
      else if(m.t==='workbookChanged')revision.value++
      else if(m.t==='state'){overlayState(m.state);copyStates.value[m.state.copy.id]=m.state;if(!params.workbook)state.value=m.state}
      else if(m.t==='block'){overlay(m.copyId,m.blockId,m.state);const s=copyStates.value[m.copyId];if(s)s.states[m.blockId]=m.state}
      else if(m.t==='closed'){delete copyStates.value[m.copyId];subscriptions=subscriptions.filter(id=>id!==m.copyId);revision.value++}
      else if(m.t==='error'){
        // Сервер отклонил правку: следующее состояние показываем как есть
        for(const [id,p] of pending)if(!p.timer)pending.delete(id)
        marks=[]
        lastError.value=m.message;clearTimeout(errorTimer);errorTimer=setTimeout(()=>lastError.value='',5000)
      }
    }
    ws.onclose=e=>{connected.value=false;if(stopped)return;
      // Связь была и пропала: плашку показываем, только если не восстановилась за 1,5 с (короткие обрывы незаметны)
      if(wasOnline&&status.value==='online'){clearTimeout(lostTimer);lostTimer=setTimeout(()=>{if(!connected.value)status.value='reconnecting'},1500)}
      if(e.code===4000){fatal.value='Эта ссылка больше не действует.';return}
      // Сессия учителя закончилась (выход в другой вкладке, смена пароля): переподключение не поможет
      if(e.code===4001){fatal.value='Сессия завершена, войдите снова.';navigateTo('/login');return}timer=setTimeout(connect,Math.min(10000,500*2**retry++))}
  }
  let queuedPulse: ReturnType<typeof setTimeout> | undefined
  function requestPulse() {
    queuedPulse ??= setTimeout(() => { queuedPulse = undefined; pulse() }, 80)
  }
  function pulse(){
    if(ws?.readyState!==WebSocket.OPEN)return
    const active=document.visibilityState==='visible'&&document.hasFocus()
    const own=sample?.()||{viewport:{blocks:[]}}
    const panels=params.workbook?subscriptions.map(copyId=>({copyId,viewport:samples.get(copyId)?.().viewport||{blocks:[]}})):undefined
    send({t:'pulse',active,...own,panels,activity:!active?'idle':Date.now()-lastInteraction<2000?'interacting':'reading'})
  }
  function interaction(){lastInteraction=Date.now()}
  // Уходя со страницы, не теряем ещё не отправленный ввод
  function hidden(){if(document.visibilityState==='hidden')flushAnswers()}
  onMounted(()=>{connect();heartbeat=setInterval(pulse,2000);document.addEventListener('pointerdown',interaction,{passive:true});document.addEventListener('keydown',interaction);document.addEventListener('wheel',interaction,{passive:true});document.addEventListener('visibilitychange',hidden)})
  onBeforeUnmount(()=>{flushAnswers();stopped=true;clearTimeout(timer);clearTimeout(lostTimer);clearTimeout(errorTimer);clearInterval(heartbeat);clearTimeout(queuedPulse);document.removeEventListener('pointerdown',interaction);document.removeEventListener('keydown',interaction);document.removeEventListener('wheel',interaction);document.removeEventListener('visibilitychange',hidden);ws?.close()})
  const room:RoomClient={requestPulse,summaries,state,copyStates,revision,participants,connected,status,participantsKnown,fatal,lastError,send,answer,queueAnswer,highlight,queueHighlight,reset,dropPending,samplePulse:fn=>{sample=fn},registerSample:(id,fn)=>{samples.set(id,fn);onBeforeUnmount(()=>samples.delete(id))},subscribe:ids=>{subscriptions=ids.slice(0,6);for(const id of Object.keys(copyStates.value))if(!subscriptions.includes(id))delete copyStates.value[id];send({t:'subscribe',copies:subscriptions})}}
  return room
}
