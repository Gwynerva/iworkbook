import { DatabaseSync, backup } from 'node:sqlite'
import { mkdirSync, existsSync, cpSync, renameSync, readFileSync, writeFileSync, realpathSync } from 'node:fs'
import { resolve, join, dirname, basename, relative, sep, isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'

function containsPath(parent, child) {
  const path = relative(parent, child)
  return path === '' || (path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path))
}

function resolveDestination(path) {
  if (existsSync(path)) return realpathSync(path)
  return join(resolveDestination(dirname(path)), basename(path))
}

function checkDb(path) {
  const db=new DatabaseSync(path,{readOnly:true})
  try {
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw new Error('Повреждённая база')
    for(const table of ['workbooks','copies','settings']) db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get()
  } finally {db.close()}
}
export async function backupData(directory, output) {
  directory=realpathSync(directory); output=resolveDestination(resolve(output))
  if(containsPath(directory,output))throw new Error('Резервная копия должна находиться вне каталога данных')
  if(existsSync(output))throw new Error('Каталог резервной копии уже существует')
  if(!existsSync(join(directory,'app.db')))throw new Error('База не найдена')
  checkDb(join(directory,'app.db'))
  mkdirSync(output,{recursive:true})
  const db=new DatabaseSync(join(directory,'app.db'),{readOnly:true})
  try {await backup(db,join(output,'app.db'))} finally {db.close()}
  if(existsSync(join(directory,'uploads')))cpSync(join(directory,'uploads'),join(output,'uploads'),{recursive:true})
  else mkdirSync(join(output,'uploads'))
  writeFileSync(join(output,'manifest.json'),JSON.stringify({version:1,createdAt:new Date().toISOString()}))
  checkDb(join(output,'app.db'))
  return {output}
}
export function restoreData(directory, input) {
  input=realpathSync(input); directory=resolve(directory)
  mkdirSync(dirname(directory),{recursive:true})
  // Resolve parent symlinks before comparing and moving directories.
  directory=join(realpathSync(dirname(directory)),directory.split(/[\\/]/).at(-1))
  if(existsSync(directory))directory=realpathSync(directory)
  if(containsPath(directory,input)||containsPath(input,directory))throw new Error('Резервная копия и данные должны быть раздельными каталогами')
  if(JSON.parse(readFileSync(join(input,'manifest.json'),'utf8')).version!==1)throw new Error('Неизвестный формат копии')
  checkDb(join(input,'app.db'))
  if(!existsSync(join(input,'uploads')))throw new Error('Нет каталога uploads')
  const staged=directory+`.restore-${Date.now()}`
  mkdirSync(staged)
  cpSync(join(input,'app.db'),join(staged,'app.db'))
  cpSync(join(input,'uploads'),join(staged,'uploads'),{recursive:true})
  const previous=existsSync(directory)?directory+`.before-restore-${Date.now()}`:undefined
  if(previous)renameSync(directory,previous)
  try{renameSync(staged,directory)}catch(error){if(previous)renameSync(previous,directory);throw error}
  return {directory,previous}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [command,...args]=process.argv.slice(2)
  const opts=Object.fromEntries(Array.from({length:args.length/2},(_,i)=>[args[i*2],args[i*2+1]]))
  if(args.length!==4||!opts['--data-dir']||!(command==='backup'?opts['--output']:command==='restore'&&opts['--input']))throw new Error('Usage: data-tools.mjs backup --data-dir PATH --output PATH | restore --data-dir PATH --input PATH (stop app first)')
  console.log(JSON.stringify(command==='backup'?await backupData(opts['--data-dir'],opts['--output']):restoreData(opts['--data-dir'],opts['--input']),null,2))
}
