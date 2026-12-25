import type {AppLanguage} from "@/i18n/settings";
import {connectionCopy} from "../connection-copy";
import {serverGuideCopy} from "../server-guide-copy";
import {supportCopy} from "../support-copy";
import {storeShowcaseCopy} from "../store-showcase-copy";
import {rulesCopy} from "../rules-copy";
import {rankingCopy} from "../rankings/copy";
import {voteDirectory} from "../voting/directory";
import {DISCORD_INVITE_URL,realmlistCommand} from "../site-config";

export const subjects = {
  connect:["Cómo jugar","Start playing","Como jogar"],
  fresh:["Necesito el juego","I need the game","Preciso do jogo"],
  existing:["Ya tengo 3.3.5a","I have 3.3.5a","Já tenho o 3.3.5a"],
  patch:["Parches y WoW.exe","Patches & WoW.exe","Patches e WoW.exe"],
  addons:["Addons","Addons","Addons"],
  realm:["Realmlist","Realmlist","Realmlist"],
  stuck:["No conecta","Can't connect","Não conecta"],
  register:["Crear cuenta","Create account","Criar conta"],
  login:["No puedo entrar","Can't sign in","Não consigo entrar"],
  recover:["Recuperar acceso","Reset password","Recuperar acesso"],
  account:["Mi cuenta","My account","Minha conta"],
  donate:["Donaciones","Donations","Doações"],
  vip:["VIP y VIP Plus","VIP & VIP Plus","VIP e VIP Plus"],
  showroom:["Probador 3D","3D showroom","Provador 3D"],
  votes:["Cómo votar","How to vote","Como votar"],
  coins:["Saldo y espera","Balance & timers","Saldo e espera"],
  armory:["Armería","Armory","Arsenal"],
  ranking:["Clasificaciones","Rankings","Classificações"],
  playtime:["Horas jugadas","Time played","Tempo de jogo"],
  kills:["Bajas PvP","PvP kills","Abates PvP"],
  server:["El reino","The realm","O reino"],
  progress:["Equipo y tiers","Gear & tiers","Equipamentos e tiers"],
  classes:["Clases","Classes","Classes"],
  pve:["Raids y jefes","Raids & bosses","Raides e chefes"],
  pvp:["PvP","PvP","PvP"],
  paragon:["Paragon","Paragon","Paragon"],
  pass:["Pase de batalla","Battle Pass","Passe de batalha"],
  transmog:["Transfiguración","Transmog","Transmog"],
  rules:["Reglas","Rules","Regras"],
  multibox:["Multiboxing","Multiboxing","Multiboxing"],
  loot:["Botín","Loot","Saque"],
  behavior:["Convivencia","Conduct","Convivência"],
  fairplay:["Juego limpio","Fair play","Jogo limpo"],
  trade:["Comercio","Trading","Comércio"],
  privacy:["Privacidad","Privacy","Privacidade"],
  ban:["Sanciones","Sanctions","Punições"],
  discord:["Soporte","Support","Suporte"],
  greet:["Temas","Topics","Temas"],
  thanks:["Gracias","Thank you","Obrigado"],
  sensitive:["Seguridad","Security","Segurança"],
  unknown:["Ayuda","Help","Ajuda"]
};
export type Topic = keyof typeof subjects;
export type Answer = {
  text:string;
  steps?:readonly string[];
  command?:string;
  links?:{label:string;href:string}[];
  next:Topic[];
};
export const initialTopics:Topic[]=["connect","donate","votes","account","server","rules"];
export const langIndex = (language:AppLanguage)=>language==="es"?0:language==="en"?1:2;

export function guide(language:AppLanguage):Record<Topic, Answer> {
  const idx=langIndex(language);
  const localize=(es:string,en:string,pt:string)=>[es,en,pt][idx];
  const connection=connectionCopy[language], info=serverGuideCopy[language], support=supportCopy[language];
  const vip=storeShowcaseCopy[language], board=rankingCopy[language], rules=rulesCopy[language];
  const link=(href:string,label:string)=>({href,label});
  const route=(path:string,id:Topic)=>link(path,subjects[id][idx]);
  const discord=link(DISCORD_INVITE_URL,localize("Unirme a Discord","Join Discord","Entrar no Discord"));
  const downloads=link("/como-conectarme#descargas",localize("Abrir descargas","Open downloads","Abrir downloads"));
  const register=route("/registro","register"), account=route("/cuenta","account");
  const recover=route("/recuperar","recover"),login=link("/login",localize("Entrar","Sign in","Entrar"));
  const armory=route("/armeria","armory"), showroom=route("/cuenta/showroom","showroom");
  const ranks="/armeria/clasificaciones", rank=route(ranks,"ranking"), server=route("/servidor","server");
  const vote=route("/votar","votes"), policies=route("/terminos-y-condiciones","rules");
  const path=(n:number)=>connection.paths[n].steps.map(s=>s.text);
  const rule=(id:string):Answer=>{
    const section=rules.sections.find(s=>s.id===id)!;
    return {text:section.title,steps:section.rules,links:[policies],next:["rules","discord"]};
  };
  return {
    greet:{text:localize("¡Bienvenido al taller! ¿En qué te ayudo?",
      "Welcome to my workshop! How can I help?",
      "Boas-vindas à oficina! Como posso ajudar?"),next:initialTopics},
    connect:{text:localize("¡Vamos a poner ese motor en marcha! Primero crea tu cuenta de Blackout si aún no la tienes. ¿Tienes WoW 3.3.5a instalado?",
      "Let’s get that engine running! Create a Blackout account first if you need one. Do you have WoW 3.3.5a installed?",
      "Vamos ligar o motor! Crie sua conta do Blackout se ainda não tiver uma. Já instalou o WoW 3.3.5a?"),
      next:["fresh","existing","stuck"],links:[register,downloads]},
    fresh:{text:connection.paths[0].intro,steps:path(0),links:[downloads,register],next:["patch","addons","stuck"]},
    existing:{text:connection.paths[1].intro,steps:[path(1)[0],path(1)[1],
      localize("Pega la línea de abajo en realmlist.wtf, guarda el archivo y abre el WoW.exe de Blackout.",
        "Paste the line below into realmlist.wtf, save it and launch Blackout’s WoW.exe.",
        "Cole a linha abaixo em realmlist.wtf, salve e abra o WoW.exe do Blackout.")],
      command:realmlistCommand,links:[downloads],next:["realm","addons","stuck"]},
    patch:{text:path(1)[0],links:[downloads],next:["addons","realm","stuck"]},
    addons:{text:localize("Nuestros clientes ya incluyen los dos addons. Si usas tu propio cliente, sigue estos pasos.",
      "Our clients already include both addons. If you have your own client, follow these steps.",
      "Nossos clientes já incluem os dois addons. Se usa seu próprio cliente, siga estes passos."),
      steps:[path(1)[1]],links:[downloads],next:["realm","stuck"]},
    realm:{text:connection.realmHelp+" "+localize("Con el juego cerrado, abre realmlist.wtf en la carpeta de idioma de Data, reemplaza su contenido por esta línea y guarda el archivo.",
      "Close the game. Open realmlist.wtf in the language folder under Data, replace its contents with this line and save.",
      "Feche o jogo. Abra realmlist.wtf na pasta do idioma dentro de Data, substitua o conteúdo por esta linha e salve."),
      command:realmlistCommand,links:[link("/como-conectarme#realmlist",connection.realmTitle)],next:["stuck","patch"]},
    stuck:{text:localize("Si el juego se queda en «Connecting», revisemos lo básico.",
      "If the game is stuck on “Connecting”, let’s check the basics.",
      "Se o jogo parar em “Connecting”, vamos conferir o básico."),
      steps:[connection.tipText,connection.realmHelp,localize("Si persiste, indica en Discord el mensaje exacto, la hora y si también falla la web. Oculta tus datos privados.",
        "If it persists, tell Discord support the exact message, time and whether the website also fails. Hide private details.",
        "Se continuar, informe no Discord a mensagem exata, o horário e se o site também falha. Oculte os dados privados.")],
      command:realmlistCommand,links:[discord],next:["realm","login","patch"]},
    register:{text:localize("Abre el registro, completa el formulario y usa tu nombre de usuario para iniciar sesión. No escribas tus datos en el chat.",
      "Open registration, complete the form and sign in with your username. Keep your details out of chat.",
      "Abra o cadastro, preencha o formulário e entre com seu nome de usuário. Não escreva seus dados no chat."),links:[register,login],next:["connect","login"]},
    login:{text:localize("En la web usa tu nombre de usuario y la contraseña de la web. Revisa las mayúsculas. Si ya juegas y no puedes entrar, recupera el acceso con tu correo registrado. Si aparece un error del servidor, avisa en Discord.",
      "Use your username and website password. Check capitalization. If you already play but can’t sign in, reset access using your registered email. Report server errors in Discord.",
      "Use seu nome de usuário e a senha do site. Confira as maiúsculas. Se já joga e não consegue entrar, recupere o acesso com o e-mail cadastrado. Informe erros do servidor no Discord."),links:[login,recover],next:["stuck","discord"]},
    recover:{text:localize("Pide el enlace de recuperación con tu correo registrado y revisa también el correo no deseado. No compartas ese enlace con nadie.",
      "Request a reset link with your registered email and check your spam folder. Never share that link.",
      "Peça o link de recuperação com seu e-mail cadastrado e confira o spam. Não compartilhe o link com ninguém."),links:[recover,discord],next:["login","connect"]},
    account:{text:localize("En Mi cuenta puedes consultar tus personajes, el estado de la cuenta, tu plan VIP y tus Vote Coins. Solo tú puedes ver tus datos al iniciar sesión.",
      "Sign in to My account to see your characters, account status, VIP plan and Vote Coins. Your details stay private.",
      "Entre em Minha conta para ver seus personagens, o estado da conta, o plano VIP e as Vote Coins. Seus dados são privados."),
      links:[account],next:["register","login","recover","ban","showroom"]},
    donate:{text:support.note,links:[discord],next:["vip","showroom"]},
    vip:{text:vip.vipIntro,steps:["VIP · "+vip.instanceText+" "+vip.vipItems+". "+vip.vipMenu+" · "+vip.vipBuff+".","VIP Plus · "+vip.plusIntro+" "+vip.mallText],
      links:[discord,account],next:["donate","showroom"]},
    showroom:{text:localize("Entra en Mi cuenta, elige un personaje del reino actual y abre el probador. Pulsa una ranura de tu equipo, compara las opciones Donor compatibles y pruébalas en 3D. Tu equipo real no cambia.",
      "Sign in, select a current-realm character and open the showroom. Pick a gear slot, compare compatible Donor options and try them in 3D. Your gear stays unchanged.",
      "Entre na sua conta, escolha um personagem do reino atual e abra o provador. Selecione um espaço, compare as opções Donor compatíveis e experimente em 3D. Seu equipamento real não muda."),links:[showroom],next:["donate","armory"]},
    votes:{text:localize("Entra en tu cuenta y elige uno de los "+voteDirectory.length+" sitios de votación. Cada clic disponible suma 1 Vote Coin a tu cuenta. Completa el voto en la página que se abre para que cuente allí.",
      "Sign in and pick one of the "+voteDirectory.length+" voting sites. Each eligible click adds 1 Vote Coin to your account. Finish the vote on the page that opens so it counts there.",
      "Entre e escolha um dos "+voteDirectory.length+" sites de votação. Cada clique disponível soma 1 Vote Coin à sua conta. Conclua o voto na página que abrir para que ele conte lá."),
      links:[vote,account],next:["coins","ranking"]},
    coins:{text:localize("Mira el saldo y el historial en Mi cuenta. Cada sitio tiene su propio reloj. Volver a abrirlo antes de que termine la espera no suma otra moneda. Si falta un punto, actualiza el saldo y comprueba el historial.",
      "Check your balance and history in My account. Each site has its own timer. Reopening it early won’t add a coin. If a coin is missing, refresh your balance and check the history.",
      "Veja o saldo e o histórico em Minha conta. Cada site tem seu próprio relógio. Reabrir antes do fim da espera não soma outra moeda. Se faltar uma, atualize o saldo e verifique o histórico."),links:[account,vote],next:["discord"]},
    armory:{text:localize("Busca al personaje por su nombre en la Armería. Abre la ficha para consultar su equipo y su aspecto en 3D. Para probar otras piezas, usa el probador de tu cuenta.",
      "Search the Armory by character name. Open the profile for gear and the 3D model. Use your account’s showroom to try other pieces.",
      "Pesquise o nome do personagem no Arsenal. Abra o perfil para ver o equipamento e o modelo 3D. Use o provador da sua conta para testar outras peças."),links:[armory],next:["showroom","ranking"]},
    ranking:{text:localize("En el Salón de la fama puedes comparar el top 10 de cada mes con el histórico. El mes cambia el día 1 a las 00:00 UTC.",
      "The Hall of Fame compares each month’s top 10 with all-time records. A new month starts on the 1st at 00:00 UTC.",
      "No Salão da Fama, compare o top 10 de cada mês com o histórico. O mês muda no dia 1º à 00:00 UTC.")+" "+board.reset,
      links:[rank],next:["playtime","kills","votes"]},
    playtime:{text:board.hoursNote+" "+board.accountNote+" "+board.hourBounds,links:[route(ranks+"?category=playtime","ranking")],next:["ranking"]},
    kills:{text:board.honorDetail+" "+board.creaturesDetail,links:[route(ranks+"?category=pvp","ranking")],next:["ranking","fairplay"]},
    server:{text:localize("Blackout es un reino personalizado de nivel 255 para WoW 3.3.5a. ¿Qué quieres explorar?",
      "Blackout is a custom level 255 realm for WoW 3.3.5a. What would you like to explore?",
      "Blackout é um reino personalizado de nível 255 para WoW 3.3.5a. O que quer explorar?"),
      links:[server,armory],next:["progress","classes","pve","pvp","ranking","pass","transmog"]},
    progress:{text:info.progressionTitle,steps:info.progressionItems.map(x=>x.text),links:[link("/guia#equipo",localize("Planear mi equipo","Plan my gear","Planejar equipamento")),server],next:["pve","paragon","pass"]},
    classes:{text:info.faq[0].answer,links:[server],next:["progress","transmog"]},
    pve:{text:info.pveIntro+" "+info.systems[1].text,links:[link("/guia#jefes",localize("Buscar un jefe","Find a boss","Buscar um chefe")),server],next:["paragon","progress"]},
    pvp:{text:info.pvpIntro+" "+board.honorDetail,links:[link("/guia#pvp",localize("Formar equipo","Find a team","Formar equipe")),route(ranks+"?category=pvp","ranking")],next:["kills","fairplay"]},
    paragon:{text:info.systems[1].text,links:[server],next:["pve","pass"]},
    pass:{text:info.systems[2].text,links:[server],next:["progress"]},
    transmog:{text:info.systems[3].text+" "+info.systems[4].text,links:[armory],next:["showroom","classes"]},
    rules:{text:rules.scope,links:[policies],next:["multibox","loot","fairplay","trade","behavior","privacy"]},
    multibox:rule("multiboxing"), loot:rule("loot"), behavior:rule("respeto"), fairplay:rule("pvp-exploits"),
    trade:rule("cuentas-comercio"),privacy:rule("privacidad"),
    ban:{text:rules.sanctionsIntro,steps:rules.sanctions,links:[account,discord],next:["rules"]},
    discord:{text:localize("El equipo te atiende en el Discord oficial de Blackout. Describe el problema y los pasos que seguiste. No compartas contraseñas ni códigos.",
      "Reach the team on Blackout’s official Discord. Describe the issue and the steps you took. Never share passwords or codes.",
      "Fale com a equipe no Discord oficial do Blackout. Descreva o problema e os passos que seguiu. Nunca compartilhe senhas ou códigos."),links:[discord],next:["donate","login"]},
    thanks:{text:localize("¡A punto para la aventura! Si se suelta otro tornillo, aquí estoy.","All tuned up! If another bolt comes loose, I’m here.","Tudo pronto para a aventura! Se outro parafuso soltar, estou aqui."),next:initialTopics},
    sensitive:{text:localize("Guarda esos datos en privado. Para recuperar tu cuenta usa el formulario oficial.",
      "Keep those details private. To recover your account, use the official form.",
      "Guarde esses dados em privado. Para recuperar a conta, use o formulário oficial."),links:[recover],next:["login","discord"]},
    unknown:{text:localize("No tengo una respuesta segura para eso. Prueba con otro tema o pregunta al equipo en Discord.",
      "I don’t have a reliable answer for that. Try another topic or ask the team on Discord.",
      "Não tenho uma resposta segura para isso. Tente outro tema ou pergunte à equipe no Discord."),links:[discord],next:initialTopics}
  };
}
