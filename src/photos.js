// 사진은 용량이 커서 localStorage 대신 IndexedDB에 저장 (날짜 -> Blob)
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
export const getPhoto = (date) => run('readonly', (s) => s.get(date))
export const delPhoto = (date) => run('readwrite', (s) => s.delete(date))
export const putPhoto = (date, blob) => run('readwrite', (s) => s.put(blob, date))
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
export const allPhotos = async () => {
  const keys = await run('readonly', (s) => s.getAllKeys())
  const out = {}
  for (const k of keys) {
    const b = await getPhoto(k)
    out[k] = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b) })
  }
  return out
}
