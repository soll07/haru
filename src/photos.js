import { supabase } from './supabase.js'

// ---- 이 기기 안의 캐시 (IndexedDB). 키는 "사용자id/날짜" ----
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('haru-photos', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('p')
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
const run = async (mode, fn) => {
  const db = await open()
  return new Promise((res, rej) => {
    const req = fn(db.transaction('p', mode).objectStore('p'))
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}
const idbGet = (k) => run('readonly', (s) => s.get(k))
const idbPut = (k, b) => run('readwrite', (s) => s.put(b, k))
const idbDel = (k) => run('readwrite', (s) => s.delete(k))
const idbKeys = () => run('readonly', (s) => s.getAllKeys())

// ---- Supabase Storage ----
const uid = async () => (await supabase.auth.getSession()).data.session.user.id
const bucket = () => supabase.storage.from('photos')
const path = (u, date) => `${u}/${date}.jpg`
const upload = (u, date, blob) =>
  bucket().upload(path(u, date), blob, { upsert: true, contentType: 'image/jpeg' })

// 서버에 사진이 있는 날짜 목록. 날짜마다 "있어요?" 하고 묻는 대신 목록을 한 번 가져와 기억해 둔다.
// (다른 기기에서 올린 사진도 보이도록 30초가 지나면 다시 가져온다)
let remote = null // { uid, dates: Set, at }
const remoteDates = async (u) => {
  if (remote && remote.uid === u && Date.now() - remote.at < 30000) return remote.dates
  const dates = new Set()
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket().list(u, { limit: 1000, offset })
    if (error) return null // 목록을 못 가져오면 "모름"으로 두고, 아래에서 직접 내려받아 본다
    for (const f of data) dates.add(f.name.replace(/\.jpg$/, ''))
    if (data.length < 1000) break
  }
  remote = { uid: u, dates, at: Date.now() }
  return dates
}

export const getPhoto = async (date) => {
  const u = await uid()
  const key = `${u}/${date}`
  const cached = await idbGet(key)
  if (cached) return cached
  const dates = await remoteDates(u)
  if (dates && !dates.has(date)) return undefined // 서버에도 없는 날짜: 요청 없이 끝
  const { data, error } = await bucket().download(path(u, date))
  if (error || !data) return undefined
  await idbPut(key, data)
  return data
}

export const putPhoto = async (date, blob) => {
  const u = await uid()
  await idbPut(`${u}/${date}`, blob)
  const { error } = await upload(u, date, blob)
  if (error) console.error('사진 업로드 실패', error)
  else if (remote && remote.uid === u) remote.dates.add(date)
}

export const delPhoto = async (date) => {
  const u = await uid()
  await idbDel(`${u}/${date}`)
  const { error } = await bucket().remove([path(u, date)])
  if (error) console.error('사진 삭제 실패', error)
  else if (remote && remote.uid === u) remote.dates.delete(date)
}

export const setPhoto = async (date, file) => {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82))
  await putPhoto(date, blob)
  return blob
}

// 백업용: 서버에 있는 내 사진 전부를 날짜 -> dataURL로
export const allPhotos = async () => {
  const u = await uid()
  const dates = (await remoteDates(u)) || []
  const out = {}
  for (const date of dates) {
    const b = await getPhoto(date)
    if (b) out[date] = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b) })
  }
  return out
}

// 로그인 전에 이 기기에 저장돼 있던 사진(키가 날짜만인 것)을 서버로 올리고 새 키로 옮김 (한 번만)
export const migrateLocalPhotos = async () => {
  const u = await uid()
  for (const k of await idbKeys()) {
    if (String(k).includes('/')) continue
    const b = await idbGet(k)
    const { error } = await upload(u, k, b)
    if (error) { console.error('예전 사진 올리기 실패', k, error); continue }
    await idbPut(`${u}/${k}`, b)
    await idbDel(k)
    remote = null // 서버에 사진이 늘었으니 목록을 다시 가져오게 함
  }
}
