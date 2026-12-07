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

export const getPhoto = async (date) => {
  const u = await uid()
  const key = `${u}/${date}`
  const cached = await idbGet(key)
  if (cached) return cached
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
}

export const delPhoto = async (date) => {
  const u = await uid()
  await idbDel(`${u}/${date}`)
  const { error } = await bucket().remove([path(u, date)])
  if (error) console.error('사진 삭제 실패', error)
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
  const { data: files } = await bucket().list(u, { limit: 1000 })
  const out = {}
  for (const f of files || []) {
    const date = f.name.replace(/\.jpg$/, '')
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
  }
}
