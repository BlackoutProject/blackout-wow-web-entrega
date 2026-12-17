"use client";
import {useInterfaceCopy} from "@/lib/use-interface-copy";
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import {useEffect,useRef,useState,type MouseEvent} from 'react';
import {useTranslation} from 'react-i18next';
import {useAuth} from '@/context/AuthContext';
import {LanguageSwitcher} from './LanguageSwitcher';
import {InterfaceSoundToggle} from './InterfaceSound';
export function SiteHeader(){
 const ui=useInterfaceCopy();
 const {t}=useTranslation();const path=usePathname().replace(/\/$/,'')||'/';const {accessToken,canManageDashboard,logout}=useAuth();const [open,setOpen]=useState(false);
 const header=useRef<HTMLElement>(null);
 const menuButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>setOpen(false),[path]);
 useEffect(()=>{
  if(!open)return;
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!event.defaultPrevented){setOpen(false);menuButton.current?.focus({preventScroll:true});}};
  const outside=(event:Event)=>{if(!header.current?.contains(event.target as Node))setOpen(false);};
  const desktop=window.matchMedia('(min-width:1181px)');
  const close=()=>setOpen(false);
  desktop.addEventListener('change',close);
  document.addEventListener('keydown',escape);
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  return()=>{
   desktop.removeEventListener('change',close);
   document.removeEventListener('keydown',escape);
   document.removeEventListener('pointerdown',outside);
   document.removeEventListener('focusin',outside);
  };
 },[open]);
 const rankings='/armeria/clasificaciones';
 const current=(href:string)=>path===href || (href!== '/armeria' && path.startsWith(href+'/')) || (href==='/armeria' && path.startsWith('/armeria/personaje/'));
 const links=[
  {href:'/servidor',label:t('nav.server')},
  {href:'/armeria',label:t('nav.armory')},
  {href:rankings,label:t('nav.rankings')},
  ...(accessToken?[{href:'/votar',label:t('nav.vote')}]:[]),
  {href:'/como-conectarme',label:t('nav.connect')},
  {href:'/terminos-y-condiciones',label:t('nav.rules')},
 ];
 if(canManageDashboard)links.push({href:'/dashboard/productos',label:t('nav.dashboard')});
 const goHome=(event:MouseEvent<HTMLAnchorElement>)=>{
  if(path!=='/'||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  setOpen(false);
  window.history.replaceState(null,'','/');
  window.scrollTo({top:0,left:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 };
 return <header ref={header} className="site-header"><div className="site-header-inner">
  <Link href="/" onClick={goHome} className="site-brand" aria-label={t('nav.homeAria')}><Image src="/warcraft/crest.webp" width={78} height={52} sizes="78px" quality={95} loading="eager" alt=""/><span>BLACKOUT<small>CUSTOM · 255 · 3.3.5a</small></span></Link>
  <nav className="site-nav" aria-label={ui("Principal")}>{links.map(l=><Link key={l.href} href={l.href} aria-current={current(l.href)?'page':undefined}>{l.label}</Link>)}</nav>
  <div className="site-header-actions">
   {!accessToken && <Link href="/registro" className="site-account site-register" onClick={()=>setOpen(false)}>{t('nav.register')}</Link>}
   <Link href={accessToken?'/cuenta':'/login'} className="site-account" onClick={()=>setOpen(false)}>
    {t(accessToken?'nav.account':'nav.login')} <span aria-hidden="true">↗</span>
   </Link>
   <LanguageSwitcher/><InterfaceSoundToggle/>
   {['/cuenta',rankings,'/votar','/cuenta/showroom','/armeria'].includes(path) && <span id="mobile-help-slot" style={{display:'contents'}}/>}
   <button ref={menuButton} type="button" className="site-menu-button" aria-controls="site-mobile-menu" aria-expanded={open} aria-label={t(open?'nav.closeMenu':'nav.openMenu')} onClick={()=>setOpen(v=>!v)}><span/><span/></button>
  </div>
 </div>
 {open && <div className="site-mobile-shade" aria-hidden="true" onClick={()=>{setOpen(false);menuButton.current?.focus({preventScroll:true});}}/>}
 <nav id="site-mobile-menu" className="site-mobile-menu" aria-label={ui("Navegación móvil")} hidden={!open}>
  <div className={accessToken?"site-mobile-tools signed-in":"site-mobile-tools"}>
    {accessToken ? <button type="button" onClick={()=>{logout();setOpen(false);}}>{t('nav.logout')}</button>
      : <Link className="site-register" href="/registro" onClick={()=>setOpen(false)}>{t('nav.register')}</Link>}
    {open && <><LanguageSwitcher menuId="mobile-language-options"/><InterfaceSoundToggle/></>}
  </div>
  {links.map(l=><Link key={l.href} href={l.href} onClick={()=>setOpen(false)} aria-current={current(l.href)?'page':undefined}>{l.label}<span aria-hidden="true">↗</span></Link>)}
 </nav></header>;
}
