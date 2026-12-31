import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
async function load(file, mocks = {}) {
  const source = await readFile(file, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const context = {
    exports: {},
    require: name => name in mocks ? mocks[name] : name.endsWith('.module.css') ? { default: new Proxy({}, { get: (_, key) => String(key) }) } : require(name),
    window: {navigator:{}}, localStorage: storage, AbortSignal, AbortController, atob,
  };
  vm.runInNewContext(compiled, context);
  return context.exports;
}

// Synthetic session only: no real account, API request or credentials.
const initial = { accessToken: 'test-session', refreshToken: 'test-refresh', portalRole: 'PLAYER' };
const memory = new Map([['blackout_wow_auth', JSON.stringify(initial)]]);
const storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
const state = [initial.accessToken, initial.refreshToken, initial.portalRole, true];
let index = 0;
const authMocks = {
  '@/lib/session-renewal': await load('src/lib/session-renewal.ts'),
  react: {
    useRef: current => ({current}),
    createContext: () => ({ Provider: 'auth-provider' }),
    useState: () => {
      const slot = index++;
      return [state[slot], value => { state[slot] = value; }];
    },
    useEffect: () => {}, useCallback: callback => callback, useMemo: factory => factory(),
  },
  '@/lib/api': { apiJson: () => { throw new Error('Logout must not require an API request'); } },
};
const { AuthProvider } = await load('src/context/AuthContext.tsx', authMocks);
const auth = AuthProvider({ children: null }).props.value;
const navigation = [];
const { resources } = await load('src/i18n/resources.ts');
const settings = await load('src/i18n/settings.ts');
const languages = [...settings.supportedLngs];
for (const language of languages) {
  const { LogoutButton } = await load('src/components/LogoutButton.tsx', {
    '@/context/AuthContext': { useAuth: () => auth },
    'next/navigation': { useRouter: () => ({ replace: path => {
      const stored = JSON.parse(memory.get('blackout_wow_auth'));
      assert.equal(stored.accessToken, null, 'Clear the session before navigating');
      assert.equal(stored.refreshToken, null, 'Clear the refresh token before navigating');
      navigation.push(path);
    } }) },
    'react-i18next': { useTranslation: () => ({ t: key => {
      assert.equal(key, 'nav.logout');
      return resources[language].translation.nav.logout;
    } }) },
  });
  const button = LogoutButton();
  assert.equal(button.type, 'button');
  assert.equal(button.props.type, 'button');
  const label = resources[language].translation.nav.logout;
  assert.equal(button.props.children[1].props.children, label);
  assert.equal(button.props['aria-label'], label);
  assert.equal(button.props.title, label);
  button.props.onClick();
}
assert.deepEqual(state.slice(0, 3), [null, null, null]);
assert.deepEqual(navigation, languages.map(() => '/login'));
const { LogoutButton: GuestButton } = await load('src/components/LogoutButton.tsx', {
  '@/context/AuthContext': { useAuth: () => ({ accessToken: null }) },
  'next/navigation': { useRouter: () => ({}) },
  'react-i18next': { useTranslation: () => ({ t: () => '' }) },
});
assert.equal(GuestButton(), null);
console.log('PASS: logout clears access/refresh tokens and role before returning to login; ES/EN/PT-BR/RU/IT/DE/FR labels and guest visibility verified with a synthetic session.');

// Exercise the real provider with synthetic API responses. No network calls.
const {loginFields}=await load('src/lib/account-access.ts');
for (const blocked of [false,true]) for (const keepSpace of [false,true]) {
  const saved = storage.setItem;
  if (blocked) storage.setItem=()=>{throw Error('Storage disabled')};
  try {
    index=0;
    const calls=[];
    const Provider=await load('src/context/AuthContext.tsx',{
      ...authMocks,
      '@/lib/api':{async apiJson(url,options){
        calls.push(url);
        assert.equal(options.method,'POST');
        const body=JSON.parse(options.body);
        if(url==='/api/v1/auth/login'){
          assert.deepEqual(body,{username:keepSpace?'Test ':'Test',password:' password '});
          return initial;
        }
        assert.equal(url,'/api/v1/auth/refresh');
        assert.deepEqual(body,{refreshToken:'test-refresh'});
        return {accessToken:'renewed',refreshToken:'rotated'};
      }},
    });
    const value=Provider.AuthProvider({children:null}).props.value;
    const form=new FormData();
    form.set('username',keepSpace?'Test ':'  Test  ');
    form.set('password',' password ');
    if(keepSpace)form.set('keepSpace','on');
    const credentials=loginFields(form);
    await value.login(credentials.username,credentials.password);
    assert.deepEqual(state.slice(0,2),['test-session','test-refresh']);
    assert.equal(await value.refreshSession('test-session'),'renewed');
    assert.deepEqual(state.slice(0,2),['renewed','rotated']);
    value.logout();
    assert.equal(await value.refreshSession('renewed'),'changed');
    assert.deepEqual(state.slice(0,3),[null,null,null]);
    assert.equal(calls.length,2);
  } finally {storage.setItem=saved;}
}
console.log('PASS: sign-in, session renewal and sign-out work with both normal and blocked storage.');

const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { showroomCopy } = await load('src/lib/donor/showroom-copy.ts');
const { armoryCopy } = await load('src/lib/armory/copy.ts');
const { voteCopy } = await load('src/lib/voting/copy.ts', { '@/i18n/settings': settings });
let signedIn = false;
let language = 'es';
const componentMocks = {
  '@/lib/session-renewal': authMocks['@/lib/session-renewal'],
  'next/link': { default: ({ href, children, ...props }) => React.createElement('a', { ...props, href }, children) },
  'next/image': { default: ({ src, alt, width, height, className }) => React.createElement('img', { src, alt, width, height, className }) },
  'react-i18next': { useTranslation: () => ({ i18n: { language } }) },
  '@/context/AuthContext': { useAuth: () => ({ accessToken: signedIn ? 'test-session' : null }) },
  '@/lib/site-config': { DISCORD_INVITE_URL: 'https://discord.gg/aH7cXcUUn4' },
  '@/lib/donor/showroom-copy': { showroomCopy },
  '@/lib/armory/copy': { armoryCopy },
  '@/lib/voting/copy': { voteCopy },
  '@/i18n/settings': settings,
  'next/dynamic': { default: () => () => null },
  './WarcraftMotion': { AmbientVideo: () => null },
};
const { StoreShowcase } = await load('src/components/StoreShowcase.tsx', {
  ...componentMocks,
  'next/dynamic': { default: () => ({ catalog, accessToken, catalogFailed, retryCatalog }) => {
    assert.equal(accessToken, 'test-session');
    assert.equal(catalog, null);
    assert.equal(catalogFailed, false);
    assert.equal(typeof retryCatalog, 'function');
    return React.createElement('section', { id: 'private-showroom' });
  } },
});
for (language of languages) {
  signedIn = false;
  assert.equal(renderToStaticMarkup(React.createElement(StoreShowcase)), '', 'Guest must not see Donor details');
  signedIn = true;
  const account = renderToStaticMarkup(React.createElement(StoreShowcase));
  assert.ok(account.includes('id="private-showroom"'), 'Authenticated users reach the dynamic showroom while its catalog loads');
  assert.ok(!/href="\/tienda|<form/.test(account), 'Showroom must not initiate purchases or points redemption');
}
console.log('PASS: showroom stays hidden from guests and opens with a retryable catalog for signed-in accounts.');

// Account navigation must remain accessible even while the account API is loading.
const perksCopy=await load('src/lib/store-showcase-copy.ts');
const statusCopy = await load('src/lib/account-status-copy.ts', { '@/i18n/settings': settings });
const {AccountStatusDetails} = await load('src/components/AccountStatusPanel.tsx',{
  ...componentMocks,
  '@phosphor-icons/react':Object.assign({},...await Promise.all(
    ['ArrowClockwise','ArrowUpRight','Clock','Crown','Gift','Check','X','IdentificationBadge','ShieldCheck','ShieldWarning']
      .map(icon=>import('@phosphor-icons/react/dist/ssr/'+icon)))),
  '@/lib/account-status-copy':statusCopy,
  '@/lib/store-showcase-copy':perksCopy,
});
const statusSample={checkedAt:1797161000,playedSeconds:912300,highestLevel:255,vipLevel:0,gmLevel:0,ban:null,mute:null};
for (const lang of languages) {
  const c=statusCopy.accountCopy(lang);
  const htmlFor=data=>renderToStaticMarkup(React.createElement(AccountStatusDetails,{data:{...statusSample,...data},language:lang}));
  const plain=htmlFor({});
  assert.ok(plain.includes(c.normal) && plain.includes(c.standard) && plain.includes(c.clear));
  assert.ok(plain.includes(c.gm) && plain.includes(c.player) && plain.includes('<strong>'+c.no+'</strong>'));
  assert.ok(htmlFor({gmLevel:null}).includes(c.unknown));
  assert.ok(htmlFor({gmLevel:1}).includes(c.moderator));
  assert.ok(htmlFor({gmLevel:1}).includes('<strong>'+c.no+'</strong>'));
  for(const gmLevel of [2,3,5]) assert.ok(htmlFor({gmLevel}).includes('<strong>'+c.yes+'</strong>'));
  const vip=htmlFor({vipLevel:1,mute:{until:null,onLoginSeconds:600,reason:'Chat'}});
  assert.ok(vip.includes('<strong>'+c.vip+'</strong>') && vip.includes(c.accountWide));
  assert.doesNotMatch(vip.replace(/<dialog[\s\S]+?<\/dialog>/g,''),/Chat|Donor|10 min/i);
  const benefits=perksCopy.storeShowcaseCopy[lang];
  assert.ok(vip.includes(c.vipTitle) && vip.includes('aria-haspopup="dialog"'));
  for(const item of [benefits.instance,benefits.vipItems,benefits.bags,'.vip','.vbuff']) assert.ok(vip.includes(item.replaceAll("&","&amp;")),item);
  assert.ok(!vip.includes(benefits.mall) && !vip.includes('/cuenta/showroom'));
  const plus=htmlFor({vipLevel:2});
  assert.ok(plus.includes(c.plusTitle));
  for(const item of [benefits.instance,benefits.mall,benefits.gear,benefits.weapons,benefits.keys]) assert.ok(plus.includes(item.replaceAll("&","&amp;")),item);
  assert.ok(plain.includes(c.compare) && !plain.includes(c.plusTitle));
  const banned=htmlFor({vipLevel:2,ban:{start:1797160000,until:null,reason:'<script>test</script>'}});
  assert.ok(banned.includes(c.plus) && banned.includes(c.permanent) && banned.includes(c.support));
  assert.ok(!banned.includes(c.normal) && !banned.includes('<script>'));
  const temp=htmlFor({ban:{start:1797160000,until:1797164000,reason:null}});
  assert.ok(temp.includes(c.temporary) && temp.includes(c.until) && temp.includes('UTC'));
  assert.ok(!htmlFor({vipLevel:3}).includes(c.plus));
}
console.log('PASS: VIP status, bans and private account details in ES/EN/PT-BR/RU/IT/DE/FR.');
const navigationMocks = {
  ...componentMocks,
  '@/lib/use-interface-copy': { useInterfaceCopy: () => text => text },
  'react-i18next': { useTranslation: () => ({ i18n: { language }, t: key => key.split('.').reduce((value, part) => value?.[part], resources[language].translation) ?? key }) },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({ replace: () => {} }) },
  '@/context/AuthContext': { useAuth: () => ({ accessToken: signedIn ? 'test-session' : null, isAuthReady: true, canManageDashboard: false, logout: () => {} }) },
  './LanguageSwitcher': { LanguageSwitcher: () => null },
  './PortalBackdrop': { PortalBackdrop: () => null },
  './WarcraftMotion': { WarcraftMotion: ({ children }) => children },
  './FooterSocialLinks': { FooterSocialLinks: () => null },
  './InterfaceSound': { InterfaceSoundToggle: () => null },
  './WarcraftVisualEffects': { WarcraftVisualEffects: () => null },
};
const { SiteHeader } = await load('src/components/SiteHeader.tsx', navigationMocks);
const { SiteShell } = await load('src/components/SiteShell.tsx', { ...navigationMocks, './SiteHeader': { SiteHeader } });
let accountFixture = null;
let accountStateIndex = 0;
const { CharacterShortcut } = await load('src/components/donor/CharacterShortcut.tsx', {
  ...navigationMocks,
  '@/lib/donor/showroom': {},
  '@phosphor-icons/react': Object.assign({}, ...await Promise.all(
    ['ArrowUpRight', 'ShieldChevron'].map(icon => import('@phosphor-icons/react/dist/ssr/' + icon)))),
});
const { default: AccountPage } = await load('src/app/cuenta/page.tsx', {
  '@phosphor-icons/react':Object.assign({},...await Promise.all(
    ['CalendarBlank','ClockCounterClockwise','GameController','LinkSimple','UsersThree']
      .map(icon=>import('@phosphor-icons/react/dist/ssr/'+icon)))),
  '@/lib/account-status-copy': statusCopy,
  '@/components/AccountStatusPanel': {AccountStatusPanel: ({children}) => React.createElement('section', {id:'private-account-status'},children)},
  '@/lib/account-access': await load('src/lib/account-access.ts'),
  '@/components/AccountAccessNotice': { AccountAccessNotice: () => null },
  '@/components/SessionPending': { SessionPending: () => null },
  '@/components/donor/CharacterShortcut': { CharacterShortcut },
  ...navigationMocks,
  react: { ...React, useState: initial => { const slot=accountStateIndex++; return React.useState(slot === 0 ? accountFixture : slot === 1 && accountFixture ? 'test-session' : initial); } },
  '@/lib/use-dialog-focus': { useDialogFocus: () => {} },
  '@/lib/api': { apiJson: () => { throw new Error('No API requests in navigation test'); } },
  '@/components/SiteShell': { SiteShell },
  '@/components/StoreShowcase': { StoreShowcase },
  '@/components/VoteCoinsPanel': { VoteCoinsPanel: ({children}) => children },
  '@/components/LogoutButton': { LogoutButton: () => null },
});
for (language of languages) {
  for (signedIn of [false, true]) {
    const shell = renderToStaticMarkup(React.createElement(SiteShell, null));
    const mobile = shell.match(/<nav id="site-mobile-menu"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
    assert.ok(mobile.includes(signedIn ? 'href="/votar"' : 'href="/registro"'));
    const actions = shell.split('class="site-header-actions"')[1].split('</header>')[0].split('<nav')[0];
    assert.ok(actions.includes(signedIn ? 'href="/cuenta"' : 'href="/login"'));
    assert.ok(!/href="\/tienda(?:\/puntos)?"/.test(shell), 'Global navigation must not expose account shop links');
    if (!signedIn) assert.ok(!/href="\/votar"/.test(shell), 'Guests must not see voting links in the header or footer');
    if (signedIn) assert.ok(!/href="\/(?:login|registro)"/.test(shell), 'Signed-in navigation must lead to the account instead of repeating sign-in links');
    accountStateIndex = 0;
    const account = renderToStaticMarkup(React.createElement(AccountPage));
    assert.ok(!/href="\/tienda(?:\/puntos)?"/.test(account), 'Account must not offer a shop or points redemption');
    const shortcut = account.match(/<section id="donor"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
    if (signedIn) {
      assert.ok(shortcut.includes('href="/cuenta/showroom"'), 'Showroom remains available inside the account while account details load');
    } else {
      assert.equal(shortcut, '');
      assert.ok(!account.includes('id="donor"'));
    }
  }
}
// A loaded synthetic account must not expose historical balance/order data in the UI.
signedIn = true;
accountFixture = { username: 'SyntheticPlayer', email: 'test@example.invalid', accountId: 42, characterCount: 3, online: false, joinDate: '2021-08-03', lastLogin: '2026-12-13T23:15:00-03:00', donationPointsBalance: 123456789, recentOrders: [{ id: 'synthetic-order', productName: 'Obsolete catalog item' }] };
for (language of languages) {
  accountStateIndex = 0;
  const account = renderToStaticMarkup(React.createElement(AccountPage));
  const text = account.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(account.includes('SyntheticPlayer'), 'Loaded account details must still render');
  assert.ok(text.includes(statusCopy.accountCopy(language).linked));
  assert.ok(text.includes('2021') && text.includes('02:15 UTC'), 'Account dates preserve calendar days and explicit time zones');
  assert.ok(!text.includes(accountFixture.email), 'Email stays in the account information dialog');
  assert.ok(account.includes('private-account-status'));
  assert.ok(!/123456789|Obsolete catalog item|href="\/tienda/.test(account), 'Commerce data and navigation must not render');
  assert.ok(!text.includes(resources[language].translation.account.navPurchases), 'Purchase history must not render');
  assert.ok(text.includes(resources[language].translation.account.navAccountInfo) && text.includes(resources[language].translation.account.navSecurity.replaceAll('&', '&amp;')), 'Account information and security remain available');
}
console.log('PASS: account showroom link, loading/loaded account states and guest visibility verified in ES/EN/PT-BR/RU/IT/DE/FR; no store, donation balance, redemption or purchase history.');
