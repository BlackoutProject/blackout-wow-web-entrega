"use client";
import {useInterfaceCopy} from "@/lib/use-interface-copy";
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import {useTranslation} from 'react-i18next';
import {SiteHeader} from './SiteHeader';
import {PortalBackdrop} from './PortalBackdrop';
import {WarcraftMotion} from './WarcraftMotion';
import {FooterSocialLinks} from './FooterSocialLinks';
import {WarcraftVisualEffects} from './WarcraftVisualEffects';
import {useAuth} from '@/context/AuthContext';
export function SiteShell({children}:{children:React.ReactNode}){
 const ui=useInterfaceCopy();
 const path=usePathname();const home=path==='/';const {t}=useTranslation();const {accessToken,canManageDashboard,logout}=useAuth();
 return <WarcraftMotion><div className={`site-shell ${home?'site-shell-home':'portal-page'}`} data-route={path.replace(/\/$/,'')}>
 <a href="#site-main" className="site-skip">{ui("Ir al contenido")}</a><SiteHeader/>{!home&&<PortalBackdrop path={path}/>}
 <main id="site-main" tabIndex={-1} className={home?'site-main':'portal-main'}>{children}</main><WarcraftVisualEffects/>
 <footer className="site-footer"><div className="site-footer-top"><Link href="/" className="site-brand"><Image src="/warcraft/crest.webp" width={96} height={72} sizes="110px" quality={85} alt=""/><span>BLACKOUT<small>{ui("ÚNICO.")}<br/>{ui("SIN LÍMITES.")}</small></span></Link><p>BLACKOUT-WOW<br/><span>{ui("Nivel 255 · PvE & PvP · Custom")}</span></p><FooterSocialLinks/></div>
 <div className="site-footer-links"><Link href="/servidor">{t('nav.server')}</Link><Link href="/armeria">{t('nav.armory')}</Link><Link href="/armeria/clasificaciones">{t("nav.rankings")}</Link>{accessToken&&<Link href="/votar">{t("nav.vote")}</Link>}<Link href="/como-conectarme">{t('nav.connect')}</Link>{!accessToken&&<><Link href="/registro">{t('nav.register')}</Link><Link href="/login">{t('nav.login')}</Link></>}<Link href="/recuperar">{t('auth.login.forgotPassword')}</Link><Link href="/terminos-y-condiciones">{t('footer.terms')}</Link>{accessToken&&<Link href="/cuenta">{t('nav.account')}</Link>}{canManageDashboard&&<Link href="/dashboard/productos">{t('nav.dashboard')}</Link>}{accessToken&&<button onClick={logout}>{t('nav.logout')}</button>}</div>
 <div className="site-footer-bottom">
   <div className="site-footer-legal"><p className="site-footer-copyright">© {new Date().getUTCFullYear()} Blackout-WoW.</p><p>{t('footer.rightsReserved')}</p></div>
   <a className="site-return-top" href="#site-main" aria-label={ui("Volver arriba")} onClick={event=>{
     if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     if(location.hash) history.replaceState(history.state,"",location.pathname+location.search);
     document.getElementById("site-main")?.focus({preventScroll:true});
     // Skip a long sweep through the media and 3D sections on tall pages.
     const instant = window.scrollY > window.innerHeight * 3 || matchMedia("(prefers-reduced-motion: reduce)").matches;
     window.scrollTo({top:0,left:0,behavior:instant?"instant":"smooth"});
   }}>
     <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
       <path d="M5 11l7-7 7 7M12 4v16"/>
     </svg>
   </a>
 </div></footer></div></WarcraftMotion>;
}
