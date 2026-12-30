import {probePath,probeFor} from "../src/lib/engineer/probe.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {subjects,guide} from "../src/lib/engineer/guide.ts";
import {answerFor} from "../src/lib/engineer/intent.ts";
import {DISCORD_INVITE_URL,realmlistCommand} from "../src/lib/site-config.ts";

const resolve=(query,last="greet")=>answerFor(query,last,guide("es")[last].next);
for(const [key,examples] of Object.entries({
  connect:["Donde me conecto?", "como empiezo a jugar", "how do I connect to this server?", "Como conectar?", "donde me coencot"],
  donate:["Quiero donar en Discord","quiero doanr","how can I donate to Blackout?","quero doar"],
  realm:["cual es el realmlist", "server address", "ip do servidor","what is the realmlist to connect"],
  fresh:["No tengo el wow","need to download the game","baixar o cliente","I do not have the game"],
  existing:["Ya tengo wow instalado", "I already have the game installed", "ja tenho wow","ya tengo el cliente, como me conecto"],
  pvp:["como funciona pvp","player versus player","jogador contra jogador"],
  addons:["AIO","what addons do I need?", "preciso dos addons"],
  login:["no puedo entrar a mi cuenta","can't log in","não consigo entrar"],
  recover:["olvidé mi contraseña","forgot my password","esqueci a senha"],
  stuck:["se queda en connecting","stuck connecting","nao conecta"],
  votes:["¿dónde voto?","how can I vote?","como votar"],
  vip:["VIP Plus","beneficios vip"],
  paragon:["Passive Tokens","Paragon"],
  coins:["ya voté","my vote balance","já votei"],
  sensitive:["mi contraseña es secreta","support@example.invalid","https://example.invalid","senha: xyz"],
  unknown:["¿puedes darme oro gratis?","zxyqvwj","🍔"]
})){
  test("Guide recognizes "+key,()=>{
    for(const text of examples)assert.equal(resolve(text),key,text);
  });
}
test("Follows up on installation and voting",()=>{
  for (const text of ["Sí","yes","sim"])assert.equal(resolve(text,"connect"),"existing");
  for (const text of ["No","nope","não"])assert.equal(resolve(text,"connect"),"fresh");
  assert.equal(resolve("no funciona","votes"),"coins");
  assert.equal(resolve("no funciona","realm"),"stuck");
});
for(const lang of ["es","en","pt","ru","it","de","fr"]){
  test("Complete topics, approved destinations and official contact · "+lang,()=>{
    const answers=guide(lang);
    assert.deepEqual(Object.keys(answers).sort(),Object.keys(subjects).sort());
    assert.equal(answers.realm.command,realmlistCommand);
    assert.equal(answers.donate.links[0].href,DISCORD_INVITE_URL);
    assert.match(answers.donate.text,/mars049799/);
    for(const [id,answer] of Object.entries(answers)){
      assert.ok(answer.text && !answer.text.includes("undefined"),id);
      assert.ok(answer.next.every(key=>answers[key]),id);
      for(const {href,label} of answer.links??[]){
        assert.ok(label && (/^\/(?!\/)/.test(href)||href===DISCORD_INVITE_URL),href);
      }
    }
  });
}
test("French questions, private details and public lookups",()=>{
  assert.equal(resolve("Où voter ?"),"votes");
  assert.equal(resolve("Comment faire un don ?"),"donate");
  assert.equal(resolve("Comment me connecter ?"),"connect");
  assert.equal(resolve("Oui","connect"),"existing");
  assert.equal(resolve("Non","connect"),"fresh");
  assert.equal(resolve("Mon mot de passe est fictif"),"sensitive");
  assert.equal(probeFor("mon identifiant est confidentiel"),undefined);
  assert.equal(probeFor("personnage Éowyn")?.name,"Éowyn");
  assert.equal(probeFor("état du serveur")?.kind,"status");
  assert.equal(probeFor("classement JcJ du mois")?.metric,"pvp");
  assert.equal(probeFor("classement historique temps de jeu")?.lifetime,true);
});
test("The engineer uses public records and remembers category and scope",()=>{
  const board=probeFor("¿Quién va primero en PvP?");
  assert.equal(probePath(board),"/api/rankings?category=pvp");
  const history=probeFor("¿Y el histórico?",board);
  assert.equal(probePath(history),"/api/rankings?category=pvp&scope=total");
  assert.equal(probePath(probeFor("and creatures",history)),"/api/rankings?category=creatures&scope=total");
  assert.equal(probePath(probeFor("Top horas este mes",history)),"/api/rankings?category=playtime");
  for (const q of ["Top votos","top pvp diciembre 2025","¿Cómo votar?","I need my password reset","top votes"])assert.equal(probeFor(q),undefined);
  for (const q of ["¿Está online el servidor?", "Is the realm down?", "O reino está online?"])assert.equal(probePath(probeFor(q)),"/api/realm-status");
});
test("Armory search requires a name and explicit context",()=>{
  for(const q of ["Busca a Acid","who is Acid?","buscar personagem Acid","ver personaje Acid"]){
    assert.equal(probePath(probeFor(q)),"/api/armory?search=Acid");
  }
  assert.equal(probeFor("Acid"),undefined);
  const ctx=probeFor("Buscar personaje");
  assert.equal(probeFor("Shàdow",ctx).name,"Shàdow");
  for(const q of ["login","password","busca foo@example.com","123456789","/cuenta","admin&foo=1","donar","clave","busca contraseña","Alex Smith"])assert.equal(probeFor(q,ctx),undefined);
});
