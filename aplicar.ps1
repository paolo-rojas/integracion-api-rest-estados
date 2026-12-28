$ErrorActionPreference="Stop"
[Console]::OutputEncoding=[Text.Encoding]::UTF8
function W($p,$c){$f=Join-Path $PWD $p;$d=Split-Path $f -Parent;if($d -and !(Test-Path $d)){New-Item -ItemType Directory -Force $d|Out-Null};[IO.File]::WriteAllText($f,$c,[Text.UTF8Encoding]::new($false))}

W "src/hooks/useTheme.ts" @"
import { useEffect, useState } from 'react';
export type Theme='light'|'dark';
const K='mente:theme';
export function useTheme(){
  const [theme,setTheme]=useState<Theme>(()=>{if(typeof window==='undefined')return 'light';const s=localStorage.getItem(K) as Theme|null;if(s==='light'||s==='dark')return s;return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';});
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem(K,theme);},[theme]);
  const toggle=()=>setTheme(t=>t==='light'?'dark':'light');
  return {theme,toggle,setTheme};
}
"@

W "src/components/ui/ThemeToggle.tsx" @"
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
export function ThemeToggle({compact=false}:{compact?:boolean}){
  const {theme,toggle}=useTheme();
  const isDark=theme==='dark';
  const label=isDark?'Modo claro':'Modo oscuro';
  return (
    <button type="button" onClick={toggle}
      aria-label={isDark?'Cambiar a modo claro':'Cambiar a modo oscuro'}
      title={label}
      className={compact?'icon-btn theme-toggle':'theme-toggle theme-toggle--full'}>
      {isDark?<Sun size={18} aria-hidden/>:<Moon size={18} aria-hidden/>}
      {!compact && <span>{label}</span>}
    </button>
  );
}
"@

$shell="src/components/layout/AppShell.tsx"
$c=[IO.File]::ReadAllText((Join-Path $PWD $shell),[Text.Encoding]::UTF8)
if($c -notmatch "ThemeToggle"){$c=$c.Replace("import { useMockScenario } from '../../api/mockScenario.ts';","import { useMockScenario } from '../../api/mockScenario.ts';`nimport { ThemeToggle } from '../ui/ThemeToggle';")}
$c=$c -replace "\s*FileJson,",""
$c=$c -replace "(<div className=`"sidebar__bottom`">)","`$1`n<ThemeToggle />"
[IO.File]::WriteAllText((Join-Path $PWD $shell),$c,[Text.UTF8Encoding]::new($false))

$css=@"

:root[data-theme='dark']{--bg:#111513;--bg-deep:#0b0f0d;--surface:#18201c;--surface-2:#1f2a25;--surface-3:#26332d;--ink:#eef3f0;--ink-soft:#c3cec8;--muted:#93a19a;--muted-2:#6f7d76;--line:#2a3631;--line-strong:#374540;--brand:#2f7a5e;--brand-strong:#3f9474;--brand-soft:#1a2a23;--accent:#ff7f56;--accent-strong:#ff9873;--accent-soft:#3a1f16;--amber-soft:#332713;--success-soft:#143026;--danger-soft:#351a16;--info-soft:#1a2338;--sidebar:#0c1411;--sidebar-2:#12201a;color-scheme:dark;}
.theme-toggle{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--surface-2);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:8px 12px;font:inherit;font-size:.85rem;font-weight:600;cursor:pointer;transition:background .2s,border-color .2s,color .2s;}
.theme-toggle:hover{background:var(--surface-3);border-color:var(--line-strong);}
.theme-toggle--full{width:100%;justify-content:flex-start;margin:10px 0 6px;background:var(--sidebar-2);color:var(--sidebar-text);border-color:rgba(255,255,255,.08);}
.theme-toggle--full:hover{background:rgba(255,255,255,.08);}
.theme-toggle.icon-btn{padding:8px;background:transparent;}
:root[data-theme='dark'] input,:root[data-theme='dark'] select,:root[data-theme='dark'] textarea{background:var(--surface-2);color:var(--ink);border-color:var(--line);}
:root[data-theme='dark'] .scenario-card,:root[data-theme='dark'] .lab-card,:root[data-theme='dark'] .lab-banner,:root[data-theme='dark'] .scenario-option,:root[data-theme='dark'] .card,:root[data-theme='dark'] .panel,:root[data-theme='dark'] .table-wrap{background:var(--surface)!important;color:var(--ink)!important;border-color:var(--line)!important;}
"@
Add-Content -Path "src/styles/global.css" -Value $css -Encoding UTF8

Get-ChildItem src -Recurse -Include *.tsx,*.ts,*.css | ForEach-Object {
  $t=[IO.File]::ReadAllText($_.FullName,[Text.Encoding]::UTF8)
  $t=$t.Replace('Ã³','ó').Replace('Ã¡','á').Replace('Ã©','é').Replace('Ã­','í').Replace('Ãº','ú').Replace('Ã±','ñ').Replace('Â·','·').Replace('â€¦','…')
  [IO.File]::WriteAllText($_.FullName,$t,[Text.UTF8Encoding]::new($false))
}

npm run typecheck
if($LASTEXITCODE -eq 0){git add .;git commit -m "feat: modo oscuro/claro + responsive + fix textos";git push;Write-Host "LISTO ✅" -ForegroundColor Green}else{Write-Host "ERROR TypeScript, revisa arriba" -ForegroundColor Red}
