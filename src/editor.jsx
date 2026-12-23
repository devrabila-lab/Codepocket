import React,{useRef,useEffect} from 'react'
import {EditorState} from '@codemirror/state'
import {EditorView,lineNumbers,keymap,highlightActiveLine,drawSelection} from '@codemirror/view'
import {defaultKeymap,indentWithTab} from '@codemirror/commands'
import {html} from '@codemirror/lang-html'
import {javascript} from '@codemirror/lang-javascript'
import {css} from '@codemirror/lang-css'
import {markdown} from '@codemirror/lang-markdown'
import {syntaxHighlighting,HighlightStyle} from '@codemirror/language'
import {tags as t} from '@lezer/highlight'
import {yCollab,yUndoManagerKeymap} from 'y-codemirror.next'
import {UndoManager} from 'yjs'
const colors=HighlightStyle.define([
 {tag:[t.angleBracket,t.meta,t.comment,t.documentMeta],color:'#85899a'},
 {tag:[t.tagName,t.keyword,t.modifier],color:'#9a36b3'},
 {tag:[t.propertyName,t.attributeName,t.variableName],color:'#255bc8'},
 {tag:[t.attributeValue,t.string],color:'#078459'},
 {tag:[t.number,t.bool],color:'#ce5d26'}
])
export function Code({doc,file,write}){
 const ref=useRef()
 useEffect(()=>{
   if(!doc)return
   const type=file.name.split('.').pop()
   const lang=type==='css'?css():['html','svg'].includes(type)?html():type==='md'?markdown():javascript({jsx:true,typescript:true})
   const code=doc.getText('code'), undo=new UndoManager(code)
   const view=new EditorView({parent:ref.current,doc:code.toString(),extensions:[
    lang,lineNumbers(),syntaxHighlighting(colors),highlightActiveLine(),drawSelection(),
    EditorState.readOnly.of(!write),EditorView.editable.of(write),EditorView.contentAttributes.of({'aria-label':'Edit '+file.name,autocorrect:'off',spellcheck:'false'}),
    yCollab(code,null,{undoManager:write?undo:false}),keymap.of(write?[...yUndoManagerKeymap,...defaultKeymap,indentWithTab]:defaultKeymap)
   ]})
   return ()=>{view.destroy();undo.destroy()}
 },[doc,write])
 return <div className="editor" ref={ref}/>
}
// No scripts, navigation or network requests in previews, even for invited editors.
export function preview(files,docs,file){
 const content=f=>docs.get(f?.id)?.getText('code').toString()||''
 const entry=file?.name.endsWith('.html')?file:files.find(f=>f.name==='index.html')||files.find(f=>f.name.endsWith('.html'))
 if(!entry)return ''
 const htmlText=content(entry)
 const clean=s=>s.replace(/^\.\//,'')
 const svg=(s)=>s.replace(/url\(["']?([^"')]+)["']?\)/gi,(_,path)=>{
  const asset=files.find(f=>f.name===clean(path)&&f.name.endsWith('.svg'))
  return asset?'url("data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(content(asset))))+'")':'none'
 })
 const processed=htmlText.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,(_,path)=>{
  const style=files.find(f=>f.name===clean(path)&&f.name.endsWith('.css'))
  return style?'<style>'+svg(content(style)).replace(/<\/style/gi,'')+'</style>':''
 }).replace(/<meta\b[^>]*>|<base\b[^>]*>/gi,'')
 return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><style>a{pointer-events:none}</style>`+processed
}
