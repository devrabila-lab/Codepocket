import * as Y from 'yjs'
export function to64(bytes) {
  let result = ''
  for (let start=0; start<bytes.length; start+=8192)
    result+=String.fromCharCode(...bytes.subarray(start,start+8192))
  return btoa(result)
}
export const from64 = s => Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export function encode(text) {
  const doc = new Y.Doc()
  doc.getText('code').insert(0,text)
  return to64(Y.encodeStateAsUpdate(doc))
}
