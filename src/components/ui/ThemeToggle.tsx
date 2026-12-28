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