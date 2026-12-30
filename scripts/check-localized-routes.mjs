import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
const base = process.argv[2] || 'http://127.0.0.1:4177';
const context = { exports: {} };
vm.runInNewContext(ts.transpileModule(await readFile('src/lib/metadata-copy.ts','utf8'), { compilerOptions: {module: ts.ModuleKind.CommonJS} }).outputText, context);
const copy = context.exports.metadataTranslations;
const pages = new Map();
const languages = ['es','en','pt','ru','it','de','fr'];
const labels = {fr:['Créer un compte','Se connecter','Changer de langue'],ru:['Регистрация','Войти','Сменить язык'],it:['Crea account','Accedi','Cambia lingua'],de:['Registrieren','Anmelden','Sprache ändern'],es:['Crear cuenta','Entrar','Cambiar idioma'],en:['Create account','Log in','Change language'],pt:['Criar conta','Entrar','Alterar idioma']};
const customClasses = {fr:['Évocateur','Chasseur de démons','Moine'],ru:['Пробудитель','Охотник на демонов','Монах'],it:['Evocatore','Cacciatore di Demoni','Monaco'],de:['Rufer','Dämonenjäger','Mönch'],es:['Evocador','Cazador de demonios','Monje'],en:['Evoker','Demon Hunter','Monk'],pt:['Conjurante','Caçador de Demônios','Monge']};
const wotlkClasses = {fr:['Paladin','Guerrier','Chevalier de la mort','Mage','Voleur','Prêtre','Chaman','Druide','Chasseur','Démoniste'],ru:['Паладин','Воин','Рыцарь смерти','Маг','Разбойник','Жрец','Шаман','Друид','Охотник','Чернокнижник'],it:['Paladino','Guerriero','Cavaliere della Morte','Mago','Ladro','Sacerdote','Sciamano','Druido','Cacciatore','Stregone'],de:['Paladin','Krieger','Todesritter','Magier','Schurke','Priester','Schamane','Druide','Jäger','Hexenmeister'],es:['Paladín','Guerrero','Caballero de la Muerte','Mago','Pícaro','Sacerdote','Chamán','Druida','Cazador','Brujo'],en:['Paladin','Warrior','Death Knight','Mage','Rogue','Priest','Shaman','Druid','Hunter','Warlock'],pt:['Paladino','Guerreiro','Cavaleiro da Morte','Mago','Ladino','Sacerdote','Xamã','Druida','Caçador','Bruxo']};
const escapeHtml = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#x27;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const lang of languages) {
  const paths = Object.keys(copy);
  for (let i=0; i<paths.length; i+=4) {
    const results = await Promise.allSettled(paths.slice(i,i+4).map(async path => {
      const response = await fetch(base+path,{headers:{cookie:'lang='+lang},signal:AbortSignal.timeout(60000)});
      assert.equal(response.status,200,lang+' '+path);
      const html=await response.text(); pages.set(lang+path,html);
      if(path==='/' || path==='/servidor') {
        assert.doesNotMatch(html, /\b\d+\s+(?:(?:custom|новых|nuovi|neue[n]?|benutzerdefinierten)\s+)?(?:hechizos|spells|feitiços|заклинани[яй]|incantesimi|zauber|sorts)/iu, 'Do not promise a fixed number of spells: '+lang+path);
        for(const name of customClasses[lang]) assert.ok(html.includes(lang==="fr" && path==="/" ? name.toLowerCase() : name),'Missing localized class '+name+' in '+lang+path);
      }
      if(path==='/servidor') {
        const overview=html.split('class="lore-stats">')[1]?.split('<nav')[0] || '';
        assert.deepEqual([...overview.matchAll(/<strong>([^<]+)<\/strong>/g)].map(match=>match[1]),['255','35','19','30+'],'Keep total raids, custom raids and maps distinct: '+lang);
        assert.ok(!/lore-watermark|lore-customization-number|0[1-4] ·/.test(html),'Decorative section numbering: '+lang);
        for(const name of wotlkClasses[lang]) assert.ok(html.includes(name),'Missing class '+name+' in '+lang);
        for(const name of {fr:['Mécagnome','Sacrenuit','Tauren de Haut-Roc'],ru:['Механогном','Ночнорождённый','Таурен Крутогорья'],it:['Meccagnomo','Nobile Oscuro','Tauren di Alto Monte'],de:['Mechagnom','Nachtgeborener','Hochbergtaure'],es:['Mecagnomo','Nocheterna','Tauren Monte Alto'],en:['Mechagnome','Nightborne','Highmountain Tauren'],pt:['Gnomecânico','Filhos da Noite','Tauren Altamontês']}[lang]) assert.ok(html.includes(name),'Untranslated morph '+name);
        for(const phrase of {fr:['plus d’options','objets de transformation','sous les traits','sorts issus d’extensions ultérieures'],ru:['варианты внешности','смены облика','играть в образе','заклинания из более поздних дополнений'],it:['più opzioni','oggetto di trasformazione','giocare con','incantesimi delle espansioni successive'],de:['Anpassungsmöglichkeiten','Verwandlungsgegenständen','als Pandare','Zauber aus späteren Erweiterungen'],es:['más opciones de apariencia','objetos de morph','jugar con ella','hechizos de expansiones posteriores'],en:['more appearance options','morph items','play with it','spells from later expansions'],pt:['mais opções de aparência','itens de morph','jogar com ela','feitiços de expansões posteriores']}[lang]) assert.ok(html.toLocaleLowerCase().includes(phrase.toLocaleLowerCase()),'Race/spell clarification missing: '+lang+' '+phrase);
        assert.ok(!/Hechizos de WotLK|WotLK spells|Feitiços de WotLK/i.test(html),'Custom spell origin must not be mislabeled: '+lang);
        assert.ok(html.includes({es:'HECHIZOS CUSTOM',en:'CUSTOM SPELLS',pt:'FEITIÇOS PERSONALIZADOS',ru:'ОСОБЫЕ ЗАКЛИНАНИЯ',it:'INCANTESIMI PERSONALIZZATI',de:'INDIVIDUELLE ZAUBER',fr:'SORTS PERSONNALISÉS'}[lang]),'Custom spell heading: '+lang);
      }
      if(path==='/registro') {
        assert.ok(new RegExp('<h[12][^>]*>'+labels[lang][0]+'</h[12]>').test(html), 'Registration heading language: '+lang);
        assert.ok(html.includes({ru:'Проверка безопасности',it:'Verifica di sicurezza',de:'Sicherheitsprüfung',fr:'Vérification de sécurité',es:'Verificación de seguridad',en:'Security verification',pt:'Verificação de segurança'}[lang]), 'Registration verification label: '+lang);
        assert.match(html, /<button[^>]*type="submit"[^>]*disabled/, 'Registration must wait for verification');
      }
      assert.ok(html.includes('<html lang="'+(lang==='pt'?'pt-BR':lang)+'"'), 'Incorrect language: '+lang+path);
      assert.ok(/<title>[^<]+<\/title>/.test(html), 'Missing title: '+lang+path);
      const metadata = copy[path.startsWith('/tienda') ? '/cuenta/showroom' : path];
      if(path==='/como-conectarme') {
        for (const url of [
          'https://storage.to/vhvKWq4Mr',
          'https://drive.google.com/file/d/1n1mIvMkVitnQJRYRBSAf5HbLzS3FpLt9/view?usp=sharing',
          'https://storage.to/t02fgrgCn',
          'https://drive.google.com/file/d/1WU5H1W1Ig6nW4ME2oHAAvxOeZqvrFoTe/view?usp=sharing',
          'https://storage.to/aBsjp0NA6',
          'https://drive.google.com/file/d/1bRomg2UUG6BSQ5ga0cN3tCmPw7z_w9h7/view?usp=sharing'
        ]) {
          assert.ok(html.includes('href="' + url + '"'), 'Updated download missing in ' + lang + ': ' + url);
        }
      }
      if(lang!=='es') {
        assert.ok(html.includes(escapeHtml(metadata[lang].title)), 'Untranslated title: '+lang+path);
        assert.ok(html.includes('name="description" content="'+escapeHtml(metadata[lang].description)+'"'), 'Untranslated description: '+lang+path);
      }
      const header=html.match(/<header class="site-header">([\s\S]*?)<\/header>/)?.[1];
      assert.ok(header,'Header missing: '+lang+path);
      assert.ok(header.includes('CUSTOM · 255 · 3.3.5a'),'Client version missing');
      const controls=header.slice(header.indexOf('site-header-actions'));
      const register=controls.indexOf(labels[lang][0]);
      const login=controls.indexOf(labels[lang][1]);
      const language=controls.indexOf(labels[lang][2]);
      assert.ok(register>=0 && login>register && language>login,'Header action order: '+lang+path);
      assert.ok(!/\b(?:nav|auth|footer)\.[a-zA-Z]+\b/.test(html.replace(/<script[\s\S]*?<\/script>/g,'')),'Unresolved translation key: '+lang+path);
    }));
    for (const result of results) if(result.status==='rejected') throw result.reason;
  }
}
let anchors=0;
const seen=new Set();
for(const [key,html] of pages) {
  const lang=key.slice(0,2),path=key.slice(2);
  for(const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const url=new URL(match[1].replaceAll('&amp;','&'),base+path);
    if(url.origin!==new URL(base).origin) continue;
    assert.ok(url.pathname!=='/' || url.hash || match[1]!=='#','Empty destination: '+key);
    const identity=lang+url.pathname+url.search+url.hash;
    if(seen.has(identity))continue;seen.add(identity);
    let destination=pages.get(lang+url.pathname);
    if(!destination){
      const response=await fetch(url,{headers:{cookie:'lang='+lang},signal:AbortSignal.timeout(30000)});
      assert.equal(response.status,200,'Broken navigation: '+identity);
      destination=await response.text();
    }
    if(url.hash){anchors++;assert.ok(destination.includes('id="'+decodeURIComponent(url.hash.slice(1))+'"'),'Broken anchor: '+identity);}
  }
}
console.log('PASS: '+pages.size+' localized route responses; titles, descriptions, version, register/login/language order.');
console.log('PASS: '+seen.size+' internal destinations across ES/EN/PT-BR/RU/IT/DE/FR, including '+anchors+' section anchors.');
