import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest'
import {DatabaseSync} from 'node:sqlite'
import * as workbooks from '../../server/utils/workbooks'
import * as copies from '../../server/utils/copies'
import * as rooms from '../../server/utils/rooms'
import * as presence from '../../server/utils/sharedRoom'
import {serverDb,flush} from './server'
import {EXERCISE_TYPES,parseExercise} from '../../shared/exercise'
import {annotationLength,exerciseFields} from '../../shared/annotations'
import {theoryText} from '../../shared/theory'
import type {Block} from '../../shared/types'
import {normalizeBlocks} from '../../shared/blocks/canonical'
let db:DatabaseSync
const exercise:Block={id:'e',type:'gaps',title:'Пропуски',content:{text:'М/а/ма м/ы/ла раму.'}}
const section:Block={id:'s',type:'section',title:'Раздел',content:{level:1}}
function setup(blocks:Block[]=[section,exercise]){const id=workbooks.createWorkbook('Тетрадь',normalizeBlocks(blocks));const copy=copies.getCopy(copies.createCopy(id,'Анна'));return {id,copy,block:copies.copyBlocks(copy).byId.get('e')!}}
function save(id:string,blocks:Block[]){return workbooks.saveWorkbookBlocks(workbooks.getWorkbook(id),normalizeBlocks(blocks))}
// Учителю нужна действующая сессия: WebSocket перепроверяет её на каждое сообщение
function peer(workbookId:string,role:'student'|'teacher',copyId?:string){const sent:any[]=[];let session:string|undefined;if(role==='teacher'){session='test-session';db.prepare('INSERT OR IGNORE INTO sessions VALUES (?,?,?)').run(session,0,Date.now()+3600e3)}return {context:{workbookId,role,copyId,session},sent,send:(s:string)=>sent.push(JSON.parse(s)),close:vi.fn()} as any}
async function handler(){vi.stubGlobal('defineWebSocketHandler',(v:unknown)=>v);return (await import('../../server/routes/_ws')).default}
function message(h:any,p:any,m:object){h.message(p,{text:()=>JSON.stringify(m)})}
beforeEach(()=>{db=serverDb()})
afterEach(()=>{db.close();vi.unstubAllGlobals()})

it('сохраняет очищенный текст, сбрасывает к исходнику и защищает ячейки учителя', async () => {
  const {id,copy}=setup([
    {id:'edit',type:'editing',title:'',content:{text:'<p>Исходник</p>'}},
    {id:'grid',type:'fillTable',title:'',content:{text:'',rows:[[{id:'c-fixed',text:'Значение'},{id:'c-answer',text:'  '}]]}},
  ])
  const h=await handler(), student=peer(id,'student',copy.id)
  h.open!(student)
  try {
    const answer=(blockId:string,key:string,value:string)=>message(h,student,{t:'answer',blockId,key,value})
    answer('edit','a','<p></p>')
    let state=copies.buildState(copy,'student')
    expect(state.states.edit?.answers.a).toBe('<p></p>')
    expect(state.blocks[0]?.doc?.initialHtml).toBe('<p>Исходник</p>')
    message(h,student,{t:'reset',blockId:'edit'})
    expect(copies.buildState(copy,'student').states.edit?.answers).toEqual({})
    answer('grid','c-fixed','замена')
    answer('grid','c-answer','<p onclick="x()"><strong>Мой ответ</strong></p>')
    state=copies.buildState(copy,'student')
    expect(state.states.grid?.answers).toEqual({'c-answer':'<p><strong>Мой ответ</strong></p>'})
    const revised=parseExercise('fillTable',{text:'',rows:[[{id:'c-new',text:''},{id:'c-answer',text:''},{id:'c-fixed',text:'Значение'}]]})
    expect(revised.doc.keys.map(k=>state.states.grid?.answers[k])).toEqual([undefined,'<p><strong>Мой ответ</strong></p>'])
  } finally { h.close!(student) }
})

it('ученик видит только использованные в ключе выделения, учитель сохраняет палитру', () => {
  const tools = ['bold', 'red', 'blue']
  const {copy} = setup([
    {id:'none', type:'marks', title:'', content:{text:'Без отметок', tools}},
    {id:'one', type:'marks', title:'', content:{text:'Два слова', roles:{w0:'red', w1:'red'}, tools}},
    {id:'many', type:'marks', title:'', content:{text:'Три разных слова', roles:{w0:'blue', w2:'bold'}, tools}},
  ])
  const student = copies.buildState(copy, 'student').blocks
  expect(student.map(b => b.doc?.tools)).toEqual([[], ['red'], ['bold', 'blue']])
  expect(student.every(b => b.key === undefined)).toBe(true)
  expect(copies.buildState(copy, 'teacher').blocks.map(b => b.doc?.tools)).toEqual([tools, tools, tools])
})


it('validates interaction targets independently from the visible fallback', () => {
  const {copy} = setup()
  const main = {blockId:'e', scope:'main', progress:0.3}
  const section = {...main, blockId:'s'}
  const focus = {target:section, at:1}
  const normalize = (blocks: unknown[], target = focus.target) => presence.normalizeViewport(copy, {blocks, primary:main, focus:{target, at:1}})
  expect(normalize([main,section]).primary?.blockId).toBe('s')
  expect(normalize([main])).toMatchObject({primary:main, focus})
  expect(normalize([main], {...section,blockId:'missing'}).focus).toBeUndefined()
  expect(presence.normalizeViewport(copy,{blocks:[main],primary:main})).toMatchObject({primary:main})
})

it('keeps teacher focus separate for two panels and distinguishes homework instances', async () => {
  const { id, copy } = setup()
  const other = copies.getCopy(copies.createCopy(id, 'Борис'))
  const first = copies.addHomework(copy, 'e')
  const second = copies.addHomework(copy, 'e')
  const note = copies.addHomeworkText(other, { text: 'Прочитать' })
  copies.saveSettings(copy)
  copies.saveSettings(other)
  const firstRow = { blockId: 'e', hwId: first.id, scope: 'homework', progress: .2 }
  const secondRow = { ...firstRow, hwId: second.id }
  const textRow = { ...firstRow, blockId: '', hwId: note.id }
  const panel = (copyId: string, target: typeof firstRow, blocks: typeof firstRow[]) => ({
    copyId, viewport: { focus: { target, at: 1 }, primary: target, blocks },
  })
  const h = await handler(), teacher = peer(id, 'teacher')
  h.open!(teacher)
  try {
    message(h, teacher, { t:'subscribe', copies:[copy.id, other.id] })
    message(h, teacher, { t:'pulse', active:true, activity:'interacting', viewport:{blocks:[]}, panels:[
      panel(copy.id, secondRow, [firstRow, secondRow]), panel(other.id, textRow, [textRow]),
    ] })
    for (const [copyId, expected] of [[copy.id,secondRow],[other.id,textRow]] as const) {
      expect(presence.workbookParticipants(id,'student',copyId).find(p=>p.role==='teacher')?.viewport)
        .toMatchObject({ primary: expected, focus: {target: expected} })
    }
    expect(presence.normalizeViewport(copy, panel(copy.id,textRow,[textRow]).viewport).primary).toBeUndefined()
  } finally { h.close!(teacher) }
})

describe('сохранение мастер-тетради и копии учеников',()=>{
 it('изменённое упражнение с данными остаётся прежней версией «С», новая версия скрыта',()=>{
  const {id,copy}=setup()
  copies.saveAnswer(copy.id,'e','g0','а','student');copies.saveHighlights(copy.id,'e',0,1,'blue')
  const hw=copies.addHomework(copy,'e');copy.settings.feedback.e='highlight';copies.setComment(copy,'e',' Молодец ');copies.saveSettings(copy)
  const other=copies.getCopy(copies.createCopy(id,'Борис'))
  expect(save(id,[section,{...exercise,content:{text:'Н/о/вый'}}])).toBe(true)
  let fresh=copies.getCopy(copy.id);const old=fresh.settings.blocks[0]!
  expect(old).toMatchObject({type:'gaps',own:{kind:'old',n:1,of:'e'},after:'e',in:'s',content:{text:'М/а/ма м/ы/ла раму.'}})
  let state=copies.buildState(fresh,'teacher')
  expect(state.blocks.map(b=>[b.id,b.code,!!b.hidden])).toEqual([['s','1',false],['e','У.1.1',true],[old.id,'У.1.С1',false]])
  expect(state.blocks[2]).toMatchObject({comment:'Молодец',feedback:'highlight',own:{kind:'old',n:1}})
  expect(state.blocks[1]).toMatchObject({feedback:'off'});expect(state.blocks[1]?.comment).toBeUndefined()
  expect(state.states[old.id]).toMatchObject({answers:{g0:'а'},highlights:[[0,1,'blue']]});expect(state.states.e).toMatchObject({answers:{},highlights:[]})
  expect(state.homework[0]).toMatchObject({id:hw.id,blockId:old.id})
  expect(copies.buildState(fresh,'student').blocks.map(b=>b.id)).toEqual(['s',old.id])
  // У ученика без данных блок просто обновился и остался виден
  expect(copies.getCopy(other.id).settings.blocks).toEqual([]);expect(copies.buildState(copies.getCopy(other.id),'student').blocks.map(b=>b.id)).toEqual(['s','e'])
  copies.saveAnswer(copy.id,'e','g0','о','student')
  save(id,[section,{...exercise,content:{text:'Тр/е/тий'}}]);expect(save(id,[section,{...exercise,content:{text:'Тр/е/тий'}}])).toBe(false)
  fresh=copies.getCopy(copy.id);const second=fresh.settings.blocks.find(b=>b.own.n===2)!
  state=copies.buildState(fresh,'teacher')
  expect(state.blocks.map(b=>b.code)).toEqual(['1','У.1.1','У.1.С2','У.1.С1'])
  expect(state.states[second.id]?.answers).toEqual({g0:'о'});expect(state.states[old.id]?.answers).toEqual({g0:'а'})
 })
 it('новые блоки приходят ученикам скрытыми, новые разделы — нет; сохранение без изменений ничего не пишет',()=>{
  const {id,copy}=setup();const before=workbooks.getWorkbook(id)
  expect(save(id,[{...section,content:{level:3},лишнее:1} as any,{...exercise,content:{text:'М/а/ма м/ы/ла раму.',sample:''}}])).toBe(false)
  expect(workbooks.getWorkbook(id)).toEqual(before);expect(copies.getCopy(copy.id).version).toBe(0)
  save(id,[section,exercise,{...section,id:'s2'},{...exercise,id:'n'},{id:'t',type:'theory',title:'Т',content:{html:'<p>Правило</p>'}}])
  expect(workbooks.getWorkbook(id).version).toBe(1)
  const fresh=copies.getCopy(copy.id);expect(fresh.settings.hidden).toEqual(['n','t'])
  expect(copies.buildState(fresh,'student').blocks.map(b=>b.id)).toEqual(['s','e','s2'])
  expect(copies.buildState(copies.getCopy(copies.createCopy(id,'Новый')),'student').blocks).toHaveLength(5)
 })
 it('удалённый блок с данными остаётся «С» на прежнем месте, блок без данных исчезает',()=>{
  const {id,copy,block}=setup([section,{...exercise,id:'first'},exercise,{...exercise,id:'gone'},{...exercise,id:'last'}])
  copies.setDone(copy.id,block.id,true);copies.saveAnswer(copy.id,'gone','g0','а','student');copies.addHomework(copy,'first');copies.saveSettings(copy)
  save(id,[section,{...exercise,id:'last'}]);expect(save(id,[section,{...exercise,id:'last'}])).toBe(false)
  const fresh=copies.getCopy(copy.id),state=copies.buildState(fresh,'student')
  expect(state.blocks.map(b=>b.code)).toEqual(['1','У.1.С1','У.1.С2','У.1.1'])
  expect(fresh.settings.blocks.map(b=>[b.own.of,b.after,b.in])).toEqual([['e','s','s'],['gone',fresh.settings.blocks[0]!.id,'s']])
  expect(state.states[fresh.settings.blocks[0]!.id]?.done).toBe(true);expect(fresh.settings.homework).toEqual([])
 })
 it('сохраняет затронутое упражнение, даже если ученик очистил все ответы',()=>{
  const {id,copy}=setup();copies.saveAnswer(copy.id,'e','g0','а','student');copies.saveAnswer(copy.id,'e','g0',null,'student');expect(copies.loadAnswers(copy.id,'e')).toEqual({})
  save(id,[section,{...exercise,content:{text:'Нов/о/е'}}]);expect(copies.getCopy(copy.id).settings.blocks).toHaveLength(1)
 })
 it('перемещение и заголовок меняют номер, но не трогают ответы; скрытие номера не меняет',()=>{
  const second={...exercise,id:'other'};const {id,copy}=setup([section,exercise,second])
  copies.saveAnswer(copy.id,'e','g0','а','student')
  save(id,[section,second,{...exercise,title:'Иначе'}])
  const fresh=copies.getCopy(copy.id);expect(fresh.settings.blocks).toEqual([]);fresh.settings.hidden=['other'];copies.saveSettings(fresh)
  const state=copies.buildState(fresh,'student')
  expect(state.blocks.find(b=>b.id==='e')).toMatchObject({code:'У.1.2',title:'Иначе'})
  expect(state.states.e?.answers).toEqual({g0:'а'})
 })
 it('сохранение атомарно при ошибке обновления копии ученика',()=>{
  const {id,copy}=setup();copies.saveAnswer(copy.id,'e','g0','а','student');const before=workbooks.getWorkbook(id)
  const real=copies.masterChanged;vi.stubGlobal('masterChanged',(...args:Parameters<typeof real>)=>{real(...args);throw new Error('fail')})
  expect(()=>save(id,[])).toThrow('fail');expect(workbooks.getWorkbook(id)).toEqual(before);expect(copies.getCopy(copy.id).settings.blocks).toEqual([]);expect(copies.loadAnswers(copy.id,'e')).toEqual({g0:'а'});vi.stubGlobal('masterChanged',real)
 })
 it('теория: пометки маркером остаются на прежней версии, содержимое очищается от опасного',()=>{
  const theory:Block={id:'t',type:'theory',title:'Теория',content:{html:'<p>Старое</p>'}}
  const {id,copy}=setup([theory]);copies.saveHighlights(copy.id,'t',0,1,'blue')
  workbooks.saveWorkbookBlocks(workbooks.getWorkbook(id),workbooks.cleanBlocks([{...theory,content:{html:'<p onclick="x()">Новое</p><script>1</script>'}}]))
  expect(workbooks.getBlocks(workbooks.getWorkbook(id))[0]?.content).toEqual({html:'<p>Новое</p>'})
  const fresh=copies.getCopy(copy.id),state=copies.buildState(fresh,'teacher');expect(state.blocks.map(b=>b.code)).toEqual(['Т.1','Т.С1']);expect(state.states.t?.highlights).toEqual([]);expect(state.states[fresh.settings.blocks[0]!.id]?.highlights).toEqual([[0,1,'blue']])
  expect(()=>workbooks.cleanBlocks([{id:'x',type:'нет'}])).toThrow('Неверный блок')
 })
})

describe('личные блоки в копии ученика',()=>{
 const mine=(id:string,n:number,text='Л/и/чное'):any=>({id,type:'gaps',title:'Личное',content:{text},own:{kind:'personal',n}})
 it('создаёт личные блоки и разделы, не сдвигая мастер-нумерацию; ученик видит их сразу',()=>{
  const {id,copy}=setup([section,exercise,{...exercise,id:'e2'}]);const other=copies.getCopy(copies.createCopy(id,'Борис'))
  const full=copies.copyDoc(copy).blocks
  expect(copies.saveCopyBlocks(copy,[full[0],full[1],mine('p1',1),{id:'ps',type:'section',title:'Своё',content:{level:2},own:{kind:'personal',n:2}},{id:'pt',type:'theory',title:'Памятка',content:{html:'<p onclick="x()">Текст</p>'},own:{kind:'personal',n:3}},full[2]])).toBe(true)
  const fresh=copies.getCopy(copy.id);expect(fresh.version).toBe(1)
  const state=copies.buildState(fresh,'student')
  expect(state.blocks.map(b=>[b.id,b.code])).toEqual([['s','1'],['e','У.1.1'],['p1','У.1.Л1'],['ps','1.Л2'],['pt','Т.1.Л2.Л3'],['e2','У.1.2']])
  expect(state.blocks.find(b=>b.id==='pt')?.html).toBe('<p>Текст</p>')
  expect(copies.buildState(copies.getCopy(other.id),'student').blocks.map(b=>b.id)).toEqual(['s','e','e2'])
  expect(copies.validateAnswer(fresh,'student','p1','g0','и')).toBeUndefined()
  expect(copies.saveCopyBlocks(fresh,copies.copyDoc(fresh).blocks)).toBe(false);expect(copies.getCopy(copy.id).version).toBe(1)
  // Мастер меняется — личные блоки остаются у своих якорей
  save(id,[section,exercise,{...exercise,id:'new'},{...exercise,id:'e2'}])
  expect(copies.buildState(copies.getCopy(copy.id),'teacher').blocks.map(b=>b.id)).toEqual(['s','e','p1','ps','pt','new','e2'])
 })
 it('правка и удаление личного блока с ответами оставляют прежнюю версию «С»; удаление «С» стирает данные',()=>{
  const {copy}=setup();let full=copies.copyDoc(copy).blocks
  copies.saveCopyBlocks(copy,[...full,mine('p1',1)]);copies.saveAnswer(copy.id,'p1','g0','и','student')
  let fresh=copies.getCopy(copy.id);full=copies.copyDoc(fresh).blocks
  copies.saveCopyBlocks(fresh,full.map(b=>b.id==='p1'?{...b,content:{text:'Друг/о/е'},own:{kind:'old',n:9}}:b))
  fresh=copies.getCopy(copy.id);const old=fresh.settings.blocks.find(b=>b.own.kind==='old')!
  expect(copies.buildState(fresh,'teacher').blocks.map(b=>[b.code,!!b.hidden])).toEqual([['1',false],['У.1.1',false],['У.1.Л1',true],['У.1.С1',false]])
  expect(copies.loadAnswers(copy.id,old.id)).toEqual({g0:'и'});expect(copies.loadAnswers(copy.id,'p1')).toEqual({})
  // «С» нельзя изменить, но можно удалить
  full=copies.copyDoc(fresh).blocks
  expect(copies.saveCopyBlocks(fresh,full.map(b=>b.id===old.id?{...b,title:'взлом',content:{text:'взлом'}}:b))).toBe(false)
  copies.saveCopyBlocks(fresh,full.filter(b=>b.id!==old.id))
  expect(copies.getCopy(copy.id).settings.blocks.map(b=>b.id)).toEqual(['p1']);expect(db.prepare('SELECT COUNT(*) n FROM answers').get()).toEqual({n:0})
 })
 it('не даёт менять мастер-блоки, подделывать «С» и повторять номера',()=>{
  const {copy}=setup();const full=copies.copyDoc(copy).blocks
  expect(copies.saveCopyBlocks(copy,full.map(b=>b.id==='e'?{...b,content:{text:'взлом'}}:b))).toBe(false)
  expect(()=>copies.saveCopyBlocks(copy,[full[0]])).toThrow('изменился')
  expect(()=>copies.saveCopyBlocks(copy,[...full,{...mine('x',1),own:{kind:'old',n:1}}])).toThrow('Неверный собственный блок')
  expect(()=>copies.saveCopyBlocks(copy,[...full,mine('x',1),mine('y',1)])).toThrow('Повторяющийся')
  expect(copies.getCopy(copy.id).settings.blocks).toEqual([])
 })
 it('комментарий учителя виден ученику, пустой текст его убирает',()=>{
  const {copy}=setup();copies.setComment(copy,'e','Проверь 2-е слово');copies.saveSettings(copy)
  expect(copies.buildState(copies.getCopy(copy.id),'student').blocks[1]?.comment).toBe('Проверь 2-е слово')
  copies.setComment(copy,'e','  ');expect(copy.settings.comments).toEqual({})
 })
})

describe('назначения ДЗ и сводки',()=>{
 it('назначает блок с датой, подразделом и комментарием; один блок можно задать несколько раз',()=>{
  const {copy,block}=setup();const a=copies.addHomework(copy,block.id,{due:'2030-01-10',group:' Карточки ',note:'до 5-й строки'}),b=copies.addHomework(copy,block.id,{due:'2030-01-17'})
  expect(a).toMatchObject({due:'2030-01-10',group:'Карточки',note:'до 5-й строки',done:false});expect(b).toMatchObject({due:'2030-01-17',done:false});expect(b.group).toBeUndefined();expect(copy.settings.homework).toHaveLength(2)
  expect(()=>copies.addHomework(copy,block.id,{due:'2030-02-31'})).toThrow('Некорректная дата');expect(copy.settings.homework).toHaveLength(2)
 })
 it.each(['theory','link'] as const)('назначает в ДЗ блок типа %s, но не раздел',type=>{
  const {copy}=setup([section,{...exercise,id:'t',type,content:type==='theory'?{html:'<p>Правило</p>'}:{url:'https://example.com',fileId:'',label:'Сайт'}}])
  const hw=copies.addHomework(copy,'t',{due:'2030-01-10'});copies.saveSettings(copy)
  expect(copies.buildState(copies.getCopy(copy.id),'student').homework[0]).toMatchObject({id:hw.id,blockId:'t',section:'Раздел'})
  expect(()=>copies.addHomework(copy,'s')).toThrow('не разделы')
 })
 it('начатое упражнение уходит в ДЗ со своими ответами и пометками маркером, «Сделано» их не трогает',()=>{
  const {copy,block}=setup();copies.saveAnswer(copy.id,block.id,'g0','а','student');copies.saveHighlights(copy.id,block.id,0,1,'yellow')
  const hw=copies.addHomework(copy,block.id,{due:'2030-01-10',note:'доделать до конца'});copies.saveSettings(copy)
  expect(copies.setHomeworkDone(copy,hw.id,true)).toBe(true)
  const state=copies.buildState(copies.getCopy(copy.id),'student')
  expect(state.homework[0]).toMatchObject({done:true,note:'доделать до конца'})
  expect(state.states[block.id]).toMatchObject({answers:{g0:'а'},highlights:[[0,1,'yellow']],done:false})
  expect(copies.validateAnswer(copies.getCopy(copy.id),'student',block.id,'g1','ы')).toBeUndefined()
  expect(copies.setHomeworkDone(copy,'нет такого',true)).toBe(false)
 })
 it('текстовый пункт живёт без блока и переживает переиздание тетради',()=>{
  const {id,copy,block}=setup();const text=copies.addHomeworkText(copy,{text:' Прислать скриншот ',due:'2030-01-10'});copies.addHomework(copy,block.id,{due:'2030-01-10',group:'СПП',note:'2-й столбик'});copies.saveSettings(copy)
  expect(text).toMatchObject({blockId:'',text:'Прислать скриншот'});expect(()=>copies.addHomeworkText(copy,{text:'  ',due:'2030-01-10'})).toThrow('Напишите')
  save(id,[section,{...exercise,content:{text:'Н/о/вый'}}])
  expect(copies.getCopy(copy.id).settings.homework).toMatchObject([{id:text.id,text:'Прислать скриншот'},{blockId:'e',due:'2030-01-10',group:'СПП',note:'2-й столбик'}])
 })
 it('хранит ссылки относительно очищенного текста и проверяет адреса и диапазоны', () => {
  const {copy} = setup()
  const link = {from: 2, to: 5, href: 'https://example.org/task'}
  const h = copies.addHomeworkText(copy, {text: '  раз два ', links: [link]})
  copies.saveSettings(copy)
  expect(copies.buildState(copies.getCopy(copy.id), 'student').homework[0]).toMatchObject({
    text: 'раз два', links: [{...link, from: 0, to: 3}],
  })
  for (const links of [[{...link, href: 'javascript:alert(1)'}], [{...link, to: 8}], [link, link]]) {
    expect(() => copies.editHomework(h, {text: 'раз два', links})).toThrow('ссылки')
  }
  copies.editHomework(h, {text: 'другой текст'})
  expect(h.links).toBeUndefined()
 })
 it('заметки учителя к дате и общая не попадают в состояние ученика',()=>{
  const {copy,block}=setup();copies.addHomework(copy,block.id,{due:'2030-01-10'});copies.setHomeworkDateNote(copy,'2030-01-10','повторить при-/пре-');copies.setHomeworkNote(copy,'готовимся к заданию 6');copies.saveSettings(copy)
  const fresh=copies.getCopy(copy.id)
  expect(copies.buildState(fresh,'teacher')).toMatchObject({homeworkNotes:{'2030-01-10':'повторить при-/пре-'},homeworkNote:'готовимся к заданию 6'})
  const student=copies.buildState(fresh,'student');expect(student.homeworkNotes).toBeUndefined();expect(student.homeworkNote).toBeUndefined();expect(JSON.stringify(student)).not.toContain('при-/пре-');expect(JSON.stringify(student)).not.toContain('заданию 6')
  copies.setHomeworkDateNote(fresh,'2030-01-10','  ');expect(fresh.settings.homeworkNotes).toEqual({})
 })
 it('перетаскивание ставит задание рядом с другим и переносит в его дату и подраздел',()=>{
  const {copy,block}=setup();const [a,b,c]=['2030-01-10','2030-01-10','2030-01-17'].map(due=>copies.addHomework(copy,block.id,{due})) as [any,any,any]
  copies.moveHomework(copy,c,{targetId:a.id,place:'before',due:'2030-01-10',group:'Карточки'});expect(copy.settings.homework.map(h=>h.id)).toEqual([c.id,a.id,b.id]);expect(c).toMatchObject({due:'2030-01-10',group:'Карточки'})
  copies.moveHomework(copy,c,{targetId:a.id,place:'after',due:'2030-01-10',group:''});expect(copy.settings.homework.map(h=>h.id)).toEqual([a.id,c.id,b.id]);expect(c.group).toBeUndefined()
  copies.moveHomework(copy,a,{targetId:null,due:'2030-01-17'});expect(copy.settings.homework.map(h=>h.id)).toEqual([c.id,b.id,a.id]);expect(a.due).toBe('2030-01-17')
  expect(()=>copies.moveHomework(copy,a,{targetId:'нет',due:'2030-01-17'})).toThrow('не найдено');expect(copy.settings.homework).toHaveLength(3)
 })
 it('переносит дату целиком вместе с заметкой или только несделанное',()=>{
  const {copy,block}=setup();const [a,b]=[1,2].map(()=>copies.addHomework(copy,block.id,{due:'2030-01-10'})) as [any,any];a.done=true;copies.setHomeworkDateNote(copy,'2030-01-10','план')
  copies.moveHomeworkDate(copy,'2030-01-10','2030-01-17',true);expect([a.due,b.due]).toEqual(['2030-01-10','2030-01-17']);expect(copy.settings.homeworkNotes).toEqual({'2030-01-10':'план'})
  copies.moveHomeworkDate(copy,'2030-01-10','2030-01-17');expect(a.due).toBe('2030-01-17');expect(copy.settings.homeworkNotes).toEqual({'2030-01-17':'план'})
  expect(()=>copies.moveHomeworkDate(copy,'2030-01-17',null)).toThrow('Выберите дату')
 })
 it('скрытую дату ученик не получает: ни заданий, ни скрытого блока, ни счётчика',()=>{
  const {copy,block}=setup([section,exercise,{...exercise,id:'x'}]);const open=copies.addHomework(copy,block.id,{due:'2999-01-10'}),secret=copies.addHomework(copy,'x',{due:'2999-01-17'});copy.settings.hidden=['x']
  copies.setHomeworkDateHidden(copy,'2999-01-17',true);copies.saveSettings(copy);const fresh=copies.getCopy(copy.id)
  const student=copies.buildState(fresh,'student');expect(student.homework.map(h=>h.id)).toEqual([open.id]);expect(student.blocks.some(b=>b.id==='x')).toBe(false);expect(student.homeworkHiddenDates).toBeUndefined()
  const teacher=copies.buildState(fresh,'teacher');expect(teacher.homework).toHaveLength(2);expect(teacher.homeworkHiddenDates).toEqual(['2999-01-17'])
  expect(copies.setHomeworkDone(fresh,secret.id,true,'student')).toBe(false);expect(copies.setHomeworkDone(fresh,secret.id,true,'teacher')).toBe(true)
  copies.setHomeworkDone(fresh,open.id,true);expect(copies.studentSummary(fresh).homeworkPending).toBe(0)
  copies.moveHomeworkDate(fresh,'2999-01-17','2999-02-01');expect(fresh.settings.homeworkHiddenDates).toEqual(['2999-02-01'])
  copies.setHomeworkDateHidden(fresh,'2999-02-01',false);expect(copies.buildState(fresh,'student').blocks.some(b=>b.id==='x')).toBe(true)
  copies.setHomeworkDateHidden(fresh,null,true);expect(fresh.settings.homeworkHiddenDates).toEqual([''])
 })
 it('перетаскивание подраздела переставляет его целиком внутри своей даты',()=>{
  const {copy,block}=setup();const add=(due:string,group?:string)=>copies.addHomework(copy,block.id,{due,group})
  const a1=add('2030-01-10'),other=add('2030-01-17','Карточки'),b1=add('2030-01-10','Карточки'),a2=add('2030-01-10'),c1=add('2030-01-10','Вводные')
  const order=()=>copy.settings.homework.map(h=>h.id)
  copies.moveHomeworkGroup(copy,'2030-01-10','Вводные','Раздел','before');expect(order()).toEqual([c1.id,other.id,a1.id,a2.id,b1.id])
  copies.moveHomeworkGroup(copy,'2030-01-10','Вводные','Раздел','after');expect(order()).toEqual([a1.id,other.id,a2.id,c1.id,b1.id])
  copies.moveHomeworkGroup(copy,'2030-01-10','Раздел','Карточки','after');expect(order()).toEqual([c1.id,other.id,b1.id,a1.id,a2.id])
  expect(()=>copies.moveHomeworkGroup(copy,'2030-01-10','Нет такого','Раздел')).toThrow('Подраздел не найден');expect(other.due).toBe('2030-01-17')
 })
 it('допускает отдельное назначение актуальной и прежней версии',()=>{
  const {id,copy,block}=setup();copies.setDone(copy.id,block.id,true);save(id,[{...exercise,content:{text:'Др/у/гой'}}]);const fresh=copies.getCopy(copy.id);copies.addHomework(fresh,fresh.settings.blocks[0]!.id);copies.addHomework(fresh,'e');expect(fresh.settings.homework.map(h=>h.blockId)).toEqual([fresh.settings.blocks[0]!.id,'e'])
 })
 it('сводка без времени и очереди проверки',()=>{
  const {copy}=setup();expect(Object.keys(copies.studentSummary(copy)).sort()).toEqual(['color','done','homeworkPending','id','lastActiveAt','progress','total'])
 })
 it('закрытая панель получает живую сводку после «Готово» учителя без передачи сводок ученику',async()=>{
  const {id,copy,block}=setup();const h=await handler(),teacher=peer(id,'teacher'),student=peer(id,'student',copy.id);h.open!(teacher);h.open!(student);message(h,teacher,{t:'subscribe',copies:[copy.id]});message(h,teacher,{t:'done',copyId:copy.id,blockId:block.id,done:true});await flush();expect(teacher.sent.findLast((m:any)=>m.t==='summaries').summaries).toContainEqual(expect.objectContaining({id:copy.id,done:1,total:1,progress:100}));expect(student.sent.some((m:any)=>m.t==='summaries')).toBe(false);h.close!(student);h.close!(teacher)
 })
})

describe('«Готово» учителя и раскрытие результатов',()=>{
 it('«Готово» учителя и «Сделано» в ДЗ не зависят друг от друга',()=>{
  const {copy,block}=setup();copies.setDone(copy.id,block.id,true);const hw=copies.addHomework(copy,block.id,{due:'2030-01-10'});copies.saveSettings(copy)
  expect(hw.done).toBe(false);copies.setHomeworkDone(copy,hw.id,true);copies.setDone(copy.id,block.id,false)
  expect(copies.loadDone(copy.id,block.id)).toBe(false);expect(copies.getCopy(copy.id).settings.homework[0]?.done).toBe(true)
  copies.setDone(copy.id,block.id,true);copies.setHomeworkDone(copy,hw.id,false);expect(copies.loadDone(copy.id,block.id)).toBe(true)
 })
 it('результат задания ДЗ считается по всему упражнению и не передаётся ученику',()=>{
  const {copy,block}=setup();copies.addHomework(copy,block.id,{due:'2030-01-10'});copies.saveSettings(copy);copies.saveAnswer(copy.id,block.id,'g0','а','student')
  expect(copies.buildState(copy,'teacher').homework[0]?.score).toMatchObject({total:2,correct:1});expect(copies.buildState(copy,'student').homework[0]?.score).toBeUndefined()
 })
 it.each(EXERCISE_TYPES)('%s: учитель засчитывает и снимает «Готово», поля закрыты для обоих',type=>{
  const content=type==='stress'?{text:'Иксы'}:type==='cards'||type==='dictation'?{text:'слово — word'}:type==='table'?{text:'Гласные: а, о'}:type==='essay'?{text:'Напишите текст'}:type==='brackets'?{text:'/пол-яблока/ и /не был/'}:type==='matching'?{text:'',pairs:[{left:{text:'кот'},right:{text:'cat'}}]}:{text:'М/а/ма м/ы/ла.'}
  const {copy,block}=setup([{...exercise,type,content}]);const key=copies.copyBlocks(copy).parsed.get(block.id)!.doc.keys[0]!
  copies.setDone(copy.id,block.id,true)
  expect(copies.buildState(copies.getCopy(copy.id),'student').states[block.id]?.done).toBe(true)
  expect(copies.studentSummary(copies.getCopy(copy.id)).done).toBe(1)
  for(const role of ['student','teacher'] as const)expect(copies.validateAnswer(copies.getCopy(copy.id),role,block.id,key,null)).toMatch('засчитано')
  copies.setDone(copy.id,block.id,false)
  expect(copies.isLocked(copies.getCopy(copy.id),block.id)).toBe(false)
  expect(copies.validateAnswer(copies.getCopy(copy.id),'teacher',block.id,key,null)).toBeUndefined()
  expect(copies.studentSummary(copies.getCopy(copy.id)).done).toBe(0)
 })
 it('не засчитывает упражнение, если сохранить статус не удалось',()=>{
  const {copy,block}=setup()
  db.exec("CREATE TRIGGER fail_progress BEFORE INSERT ON block_progress BEGIN SELECT RAISE(ABORT,'disk failure'); END;")
  expect(()=>copies.setDone(copy.id,block.id,true)).toThrow('disk failure');expect(copies.loadDone(copy.id,block.id)).toBe(false)
 })
 it('проверка: учителю — все отметки и правильные ответы, ученику — только разрешённое',()=>{
  const {copy,block}=setup()
  let teacher=copies.buildState(copy,'teacher').states[block.id]!;expect(teacher.verdicts).toEqual({});expect(teacher.expected).toEqual({})
  copies.saveAnswer(copy.id,block.id,'g0','б','student')
  let s=copies.buildState(copy,'student');expect(s.blocks[1]?.key).toBeUndefined();expect(s.states[block.id]).toMatchObject({verdicts:{},expected:{}});expect(s.states[block.id]?.score).toBeUndefined()
  teacher=copies.buildState(copy,'teacher').states[block.id]!
  expect(teacher.verdicts).toEqual({g0:'bad',g1:'empty'});expect(teacher.expected).toEqual({g0:'а',g1:'ы'});expect(teacher.score?.wrong).toBe(1)
  copies.saveAnswer(copy.id,block.id,'g1','ы','teacher')
  expect(copies.buildState(copy,'teacher').states[block.id]?.verdicts).toEqual({g0:'bad',g1:'ok'})
  copies.saveAnswer(copy.id,block.id,'g1',null,'teacher')
  copy.settings.feedback[block.id]='highlight';s=copies.buildState(copy,'student');expect(s.states[block.id]?.verdicts).toEqual({g0:'bad'});expect(s.states[block.id]?.expected).toEqual({})
  copy.settings.feedback[block.id]='autocorrect';s=copies.buildState(copy,'student');expect(s.states[block.id]?.expected).toEqual({g0:'а'})
  copy.settings.feedback[block.id]='highlight'
  copies.setDone(copy.id,block.id,true)
  expect(copies.buildState(copy,'teacher').states[block.id]?.score?.wrong).toBe(2)
  s=copies.buildState(copy,'student');expect(s.states[block.id]?.verdicts).toEqual({g0:'bad'})
  copy.settings.feedback[block.id]='autocorrect';s=copies.buildState(copy,'student');expect(s.states[block.id]?.expected).toEqual({g0:'а'});expect(s.states[block.id]?.answers.g0).toBe('б')
 })
 it('«не указано» в режимах ошибок видно учителю сразу, ученику — никогда',()=>{
  const {copy,block}=setup([{...exercise,type:'brackets',content:{text:'/пол-яблока/ и /не был/'}}])
  expect(copies.buildState(copy,'teacher').states[block.id]?.verdicts).toEqual({})
  copy.settings.feedback[block.id]='highlight'
  expect(copies.buildState(copy,'teacher').states[block.id]?.verdicts).toEqual({b0:'empty',b1:'empty'})
  expect(copies.buildState(copy,'student').states[block.id]?.verdicts).toEqual({})
  copies.setDone(copy.id,block.id,true);expect(copies.buildState(copy,'student').states[block.id]?.verdicts).toEqual({})
  for(const [type,text] of [['punctuation','Я знаю, что он придёт.'],['members','Мама мыла раму.']] as const){
   const s=setup([{...exercise,type,content:{text,roles:{w0:'subj'}}}]);s.copy.settings.feedback[s.block.id]='autocorrect'
   expect(Object.values(copies.buildState(s.copy,'teacher').states[s.block.id]!.verdicts)).toContain('empty')
   expect(copies.buildState(s.copy,'student').states[s.block.id]?.verdicts).toEqual({})
   copies.setDone(s.copy.id,s.block.id,true);expect(copies.buildState(s.copy,'student').states[s.block.id]?.verdicts).toEqual({})
  }
 })
 it('«Сделано» на обоих назначениях одного упражнения не завершает его и не закрывает поля',()=>{
  const {copy,block}=setup();const first=copies.addHomework(copy,block.id,{due:'2030-01-10'}),second=copies.addHomework(copy,block.id,{due:'2030-01-17'});copies.saveSettings(copy)
  copies.setHomeworkDone(copy,first.id,true);copies.setHomeworkDone(copy,second.id,true)
  expect(copies.loadDone(copy.id,block.id)).toBe(false);expect(copies.isLocked(copy,block.id)).toBe(false);expect(copies.studentSummary(copy).progress).toBe(0)
  expect(copies.buildState(copy,'student').states[block.id]?.done).toBe(false)
 })
 it('отдельно считает актуальное задание и прежнюю версию, в том числе доступное только в ДЗ',()=>{
  const {id,copy,block}=setup();copies.setDone(copy.id,block.id,true);save(id,[section,{...exercise,content:{text:'Др/у/гой'}}]);const fresh=copies.getCopy(copy.id)
  expect(fresh.settings.hidden).toEqual(['e']);expect(copies.studentSummary(fresh).progress).toBe(100);copies.addHomework(fresh,'e');copies.saveSettings(fresh);expect(copies.studentSummary(fresh).progress).toBe(50);fresh.settings.homework=[];fresh.settings.hidden=[];expect(copies.studentSummary(fresh).progress).toBe(50)
 })
})

describe('WebSocket и изоляция панелей',()=>{
 it('возвращает 404 при подключении к удалённой комнате без необработанного исключения',async()=>{
  const h=await handler();vi.stubGlobal('teacherSession',()=>'test-session');const result=await h.upgrade!({url:'http://localhost/_ws?workbook=deleted',headers:new Headers(),context:{}} as any);expect((result as Response).status).toBe(404)
 })
 it('подписывает до шести разрешённых учеников через одно подключение и не принимает чужого',async()=>{
  const {id,copy}=setup();const other=copies.getCopy(copies.createCopy(id,'Борис'));const foreign=setup();const h=await handler(),p=peer(id,'teacher')
  message(h,p,{t:'subscribe',copies:[copy.id,other.id,foreign.copy.id]});expect(p.context.subscriptions).toEqual([copy.id,other.id]);message(h,p,{t:'subscribe',copies:Array(7).fill(copy.id)});expect(p.context.subscriptions).toEqual([copy.id,other.id]);expect(p.sent.filter((m:any)=>m.t==='state').map((m:any)=>m.state.copy.id)).toEqual([copy.id,other.id])
  message(h,p,{t:'highlight',copyId:foreign.copy.id,blockId:'e',from:0,to:1,color:'blue'});expect(copies.loadHighlights(foreign.copy.id,'e')).toEqual([])
  message(h,p,{t:'answer',copyId:foreign.copy.id,blockId:'e',key:'g0',value:'а'});expect(copies.loadAnswers(foreign.copy.id,'e')).toEqual({});h.close!(p)
 })
 it('поля общие: правки ученика и учителя сразу видны обоим; «Готово» ставит и снимает только учитель',async()=>{
  const {id,copy,block}=setup();const h=await handler(),t=peer(id,'teacher'),s=peer(id,'student',copy.id);h.open!(s)
  message(h,t,{t:'subscribe',copies:[copy.id]})
  message(h,s,{t:'answer',blockId:block.id,key:'g0',value:'о'})
  expect(t.sent.findLast((m:any)=>m.t==='state').state.states[block.id].answers).toEqual({g0:'о'})
  message(h,t,{t:'answer',copyId:copy.id,blockId:block.id,key:'g1',value:'ы'})
  expect(s.sent.findLast((m:any)=>m.t==='state').state.states[block.id].answers).toEqual({g0:'о',g1:'ы'})
  expect(db.prepare('SELECT by FROM answers WHERE item_key=?').get('g1')).toEqual({by:'teacher'})
  message(h,s,{t:'done',blockId:block.id,done:true});expect(copies.loadDone(copy.id,block.id)).toBe(false)
  message(h,t,{t:'done',copyId:copy.id,blockId:block.id,done:true});expect(copies.loadDone(copy.id,block.id)).toBe(true)
  message(h,s,{t:'answer',blockId:block.id,key:'g0',value:'а'});message(h,t,{t:'answer',copyId:copy.id,blockId:block.id,key:'g0',value:'а'})
  expect(copies.loadAnswers(copy.id,block.id)).toEqual({g0:'о',g1:'ы'})
  message(h,s,{t:'done',blockId:block.id,done:false});expect(copies.loadDone(copy.id,block.id)).toBe(true)
  message(h,t,{t:'done',copyId:copy.id,blockId:block.id,done:false});message(h,s,{t:'answer',blockId:block.id,key:'g0',value:'а'})
  expect(copies.loadAnswers(copy.id,block.id)).toEqual({g0:'а',g1:'ы'});h.close!(s);h.close!(t)
 })
 it('«Сделано» в ДЗ ставит и ученик, и учитель; счётчик учителя обновляется сразу',async()=>{
  const {id,copy,block}=setup();const hw=copies.addHomework(copy,block.id,{due:'2999-01-10'});copies.saveSettings(copy)
  const h=await handler(),t=peer(id,'teacher'),s=peer(id,'student',copy.id);h.open!(t);h.open!(s);message(h,t,{t:'subscribe',copies:[copy.id]})
  message(h,s,{t:'hwDone',hwId:hw.id,done:true});await flush()
  expect(t.sent.findLast((m:any)=>m.t==='state').state.homework[0].done).toBe(true);expect(t.sent.findLast((m:any)=>m.t==='summaries').summaries).toContainEqual(expect.objectContaining({id:copy.id,homeworkPending:0}))
  message(h,t,{t:'hwDone',copyId:copy.id,hwId:hw.id,done:false});expect(s.sent.findLast((m:any)=>m.t==='state').state.homework[0].done).toBe(false)
  message(h,s,{t:'hwDone',hwId:'чужое',done:true});message(h,s,{t:'hwDone',hwId:hw.id,done:'да'});expect(copies.getCopy(copy.id).settings.homework[0]?.done).toBe(false);expect(copies.loadDone(copy.id,block.id)).toBe(false)
  h.close!(s);h.close!(t)
 })
 it('передаёт позицию учителя только ученику его панели и помечает скрытую позицию последней',async()=>{
  const {id,copy}=setup();const other=copies.getCopy(copies.createCopy(id,'Борис'));const h=await handler(),t=peer(id,'teacher'),s=peer(id,'student',copy.id),o=peer(id,'student',other.id)
  for(const p of [t,s,o])h.open!(p)
  message(h,t,{t:'subscribe',copies:[copy.id,other.id]});const b={blockId:'e',scope:'main',progress:.5};const viewport={blocks:[b],primary:b}
  message(h,t,{t:'pulse',active:true,activity:'reading',viewport:{blocks:[]},panels:[{copyId:copy.id,viewport}]})
  let visible=presence.workbookParticipants(id,'student',copy.id);expect(visible.find(p=>p.role==='teacher')?.viewport?.primary?.blockId).toBe('e');expect(visible.some(p=>p.id===other.id)).toBe(false)
  expect(presence.workbookParticipants(id,'student',other.id).find(p=>p.role==='teacher')?.viewport).toBeUndefined()
  message(h,t,{t:'pulse',active:true,activity:'reading',viewport:{blocks:[]},panels:[]});expect(presence.workbookParticipants(id,'student',copy.id).find(p=>p.role==='teacher')).toMatchObject({last:true})
  for(const p of [t,s,o])h.close!(p)
 })
 it('пульс отмечает активность ученика и не ведёт учёт времени',async()=>{
  const {id,copy,block}=setup();const h=await handler(),p=peer(id,'student',copy.id),b={blockId:block.id,scope:'main',progress:.5}
  message(h,p,{t:'pulse',active:true,activity:'interacting',viewport:{blocks:[b],primary:b},time:{anchor:`b:${block.id}`,seconds:2}})
  expect(copies.getCopy(copy.id).last_active_at).toBeGreaterThan(0);expect(db.prepare('SELECT COUNT(*) n FROM block_progress').get()).toEqual({n:0})
 })

 it('объединяет несколько вкладок и удаляет участника после закрытия последней',async()=>{
  const {id,copy}=setup();const h=await handler(),a=peer(id,'student',copy.id),b=peer(id,'student',copy.id);h.open!(a);h.open!(b);expect(presence.workbookParticipants(id).filter(p=>p.id===copy.id)).toHaveLength(1);h.close!(a);expect(presence.workbookParticipants(id).filter(p=>p.id===copy.id)).toHaveLength(1);h.close!(b);expect(presence.workbookParticipants(id)).toEqual([])
 })
})

describe('адресация выделений', () => {
  it('учитывает HTML-сущности и форматирование теории', () => {
    expect(theoryText('<p>А &amp; <strong>Б</strong>&nbsp;😀</p>')).toBe('А & Б\u00a0😀')
  })
  it.each(['table', 'essay', 'cards', 'dictation'] as const)('выделяет текст упражнения %s без токенов', (type) => {
    const text = type === 'table' ? 'Столбец: слово' : type === 'essay' ? 'Условие сочинения' : 'слово — перевод'
    const doc = parseExercise(type, { text }).doc
    const fields = exerciseFields(doc)
    expect(fields.length).toBeGreaterThan(0)
    expect(annotationLength(doc)).toBeGreaterThan(0)
    expect(new Set(fields.map((f) => f.offset)).size).toBe(fields.length)
  })
})


describe('маркер отрезками, «Заново» и копирование блоков', () => {
  it('маркер: отрезки сохраняются, сливаются и стираются; за пределами текста — отклоняются', async () => {
    const { id, copy, block } = setup()
    const h = await handler(), s = peer(id, 'student', copy.id)
    h.open!(s)
    // «М/а/ма м/ы/ла раму.» — 15 позиций: буквы текста, пробелы и два поля по одной позиции
    expect(annotationLength(copies.copyBlocks(copy).parsed.get(block.id)!.doc)).toBe(15)
    message(h, s, { t: 'highlight', blockId: block.id, from: 0, to: 4, color: 'yellow' })
    message(h, s, { t: 'highlight', blockId: block.id, from: 4, to: 9, color: 'yellow' })
    expect(copies.loadHighlights(copy.id, block.id)).toEqual([[0, 9, 'yellow']])
    message(h, s, { t: 'highlight', blockId: block.id, from: 2, to: 3, color: null })
    expect(copies.loadHighlights(copy.id, block.id)).toEqual([[0, 2, 'yellow'], [3, 9, 'yellow']])
    expect(s.sent.findLast((m: any) => m.t === 'block').state.highlights).toEqual([[0, 2, 'yellow'], [3, 9, 'yellow']])
    for (const bad of [{ from: 3, to: 3 }, { from: -1, to: 2 }, { from: 0, to: 16 }, { from: 0.5, to: 2 }, { from: 0, to: 2, color: 'red' }]) message(h, s, { t: 'highlight', blockId: block.id, color: 'blue', ...bad })
    expect(copies.loadHighlights(copy.id, block.id)).toEqual([[0, 2, 'yellow'], [3, 9, 'yellow']])
  })
  it('«Заново» стирает ответы и ход выполнения, но не пометки; засчитанное ученик не сбрасывает', async () => {
    const { id, copy, block } = setup()
    const h = await handler(), t = peer(id, 'teacher'), s = peer(id, 'student', copy.id)
    h.open!(s)
    message(h, t, { t: 'subscribe', copies: [copy.id] })
    message(h, s, { t: 'answer', blockId: block.id, key: 'g0', value: 'а' })
    message(h, s, { t: 'highlight', blockId: block.id, from: 0, to: 1, color: 'blue' })
    message(h, s, { t: 'reset', blockId: block.id })
    expect(copies.loadAnswers(copy.id, block.id)).toEqual({})
    expect(t.sent.findLast((m: any) => m.t === 'state').state.states[block.id]).toMatchObject({ answers: {}, started: false, highlights: [[0, 1, 'blue']] })
    message(h, s, { t: 'answer', blockId: block.id, key: 'g0', value: 'а' })
    message(h, t, { t: 'done', copyId: copy.id, blockId: block.id, done: true })
    message(h, s, { t: 'reset', blockId: block.id })
    expect(copies.loadAnswers(copy.id, block.id)).toEqual({ g0: 'а' })
    expect(s.sent.at(-1)).toMatchObject({ t: 'error' })
    message(h, t, { t: 'reset', copyId: copy.id, blockId: block.id })
    expect(copies.loadAnswers(copy.id, block.id)).toEqual({})
    expect(s.sent.findLast((m: any) => m.t === 'state').state.states[block.id]).toMatchObject({ answers: {}, done: false, started: false })
    // Теорию и чужие блоки сбросить нельзя: сообщение просто не выполняется
    message(h, s, { t: 'reset', blockId: 's' })
    message(h, s, { t: 'reset', blockId: 'нет' })
  })
  it('блоки копируются в конец другой тетради с новыми id и попадают в копии её учеников', async () => {
    setup()
    const target = workbooks.createWorkbook('Вторая', normalizeBlocks([{ id: 'e', type: 'theory', title: 'Т', content: { html: '<p>x</p>' } }]))
    const pupil = copies.getCopy(copies.createCopy(target, 'Вера'))
    let body: unknown = { blocks: [{ ...exercise, own: { kind: 'personal', n: 1 } }] }
    vi.stubGlobal('defineEventHandler', (v: unknown) => v)
    vi.stubGlobal('requireTeacher', () => {})
    vi.stubGlobal('getRouterParam', () => target)
    vi.stubGlobal('readBody', async () => body)
    const post = (await import('../../server/api/workbooks/[id]/blocks.post')).default as unknown as (event: object) => Promise<unknown>
    expect(await post({})).toEqual({ title: 'Вторая', added: 1 })
    const blocks = workbooks.getBlocks(workbooks.getWorkbook(target))
    expect(blocks).toHaveLength(2)
    expect(blocks[1]).toMatchObject({ type: 'gaps', title: 'Пропуски', content: exercise.content })
    expect(blocks[1]!.id).not.toBe('e')
    expect(blocks[1]).not.toHaveProperty('own')
    expect(copies.buildState(copies.getCopy(pupil.id), 'teacher').blocks.map((b) => b.type)).toEqual(['theory', 'gaps'])
    body = { blocks: [] }
    await expect(post({})).rejects.toThrow('Нет блоков')
  })
})
