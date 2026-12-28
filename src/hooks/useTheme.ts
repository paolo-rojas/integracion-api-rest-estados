import { useEffect, useState } from 'react';
export type Theme='light'|'dark';
const K='mente:theme';
export function useTheme(){
  const [theme,setTheme]=useState<Theme>(()=>{if(typeof window==='undefined')return 'light';const s=localStorage.getItem(K) as Theme|null;if(s==='light'||s==='dark')return s;return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';});
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem(K,theme);},[theme]);
  const toggle=()=>setTheme(t=>t==='light'?'dark':'light');
  return {theme,toggle,setTheme};
}