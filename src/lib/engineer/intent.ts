import {subjects,type Topic} from "./guide";

// Multilingual training examples for the on-device nearest-neighbour classifier.
// Longer phrases disambiguate "no tengo WoW" from "ya tengo WoW".
const examples:Partial<Record<Topic,string>>={
  connect:"como me conecto|donde me conecto|como empezar a jugar|como entrar al servidor|quiero jugar|instalar wow|conectar|soy nuevo|how do i connect|join the server|how can i play|new player|como conectar|como entrar no servidor|como comeco a jogar|como jogar|quiero entrar al juego|entrar al juego|juegar|how do i get started|how do i start|quiero entrar|como ingresar",
  fresh:"no tengo wow|no lo tengo instalado|no tengo cliente|no tengo el juego|descargar juego|descarga del cliente|bajar wow|descargas|download client|download game|i don't have wow|need to install wow|fresh install|nao tenho o jogo|baixar o cliente|nao tenho wow|descargar wow",
  existing:"ya tengo wow|tengo wow instalado|tengo cliente|ya tengo el juego|usar mi cliente|tengo 335a|i have wow installed|already installed|use my own client|ja tenho wow|tenho o jogo instalado|meu cliente 335a|ya lo tengo instalado|tengo el juego instalado|already installed wow|como usar el wow que tengo",
  patch:"parches|patch|patches|donde pongo el exe|wow exe|ejecutable|executavel|archivos en data|parche|actualizar el juego|install patches|game files",
  addons:"addon|addons obligatorios|aio|druid c fix|complementos|interface|instalar addons|addons obrigatorios|required addons|preciso dos addons|que addons necesito|where do i get the addons",
  realm:"realmlist|realmlist wtf|realm list|realm|ip servidor|direccion de conexion|logon|realmist|realmlis|server address|ip do servidor|servidor ip|realmlist do jogo",
  stuck:"connecting|stuck connecting|no conecta|no puedo entrar al juego|no me conecta al server|no carga el juego|servidor caido|caido|lag|error de conexion|no se conecta|se queda conectando|connection timed out|can't connect to server|connection error|server down|nao conecta|travado conectando|servidor caiu|error 132|no puedo entrar al servidor|no me deja entrar al servidor|no puedo acceder al juego|juego no abre|no me inicia el juego",
  register:"registrarme|registro|crear cuenta|como me registro|nueva cuenta|register|sign up|create account|registrar|cadastro|cadastrar|criar conta|no tengo cuenta|no tengo una cuenta|i don't have an account|nao tenho conta",
  login:"login|log in|no puedo iniciar sesion|no puedo entrar|no entro a la web|no me deja entrar|acceder|entrar en mi cuenta|credenciales incorrectas|contraseña incorrecta|sign in|cannot log in|wrong password|cant login|nao consigo entrar|fazer login|erro ao entrar",
  recover:"recuperar contraseña|olvidé la contraseña|olvide mi clave|contrasena|recuperar cuenta|password|forgot password|reset password|forgot my password|esqueci a senha|recuperar senha|senha",
  account:"cuenta|mi perfil|estado de cuenta|mi cuenta|cuenta de juego|panel|my account|profile|account settings|minha conta|perfil|permisos gm",
  donate:"donar|quiero donar|donde dono|donaciones|donacion|donor|apoyar|comprar|donativo|precio|cuanto cuesta|donate|donation|buy|prices|support the server|quero doar|doacao|doar|doacoes|doador|mars049799|dona|donr|donde se dona|como puedo dornar|como hago una donación",
  vip:"vip|vip plus|vip+|beneficios vip|diferencia entre vip y vip plus|como ser vip|vip perks|vip benefits|vantagens vip",
  showroom:"show room|showroom|probador|equipo donor|set donor|donor gear|probar piezas|comparar set|vestidor|try on gear|provador|experimentar itens",
  votes:"votar|voto|votos|como se vota|donde voto|votacion|vote|how do i vote|voting|topg|xtremetop100|gtop100|votacao|como eu voto|votando|vote site|quiero votar|votar para ganar coins",
  coins:"vote token|vote tokens|token de voto|tokens de voto|saldo de tokens|no recibi mi token|no me dio el token|vote coin|vote coins|vp|puntos de voto|saldo|no recibi mi punto|ya vote|no me dio el punto|cada cuanto puedo votar|no me deja votar|cooldown|historial de votos|no points|vote points|vote balance|i voted|how often can i vote|ja votei|nao recebi os pontos|tempo de espera|saldo vote coins|ya vote y no sale mi moneda|no me llegaron los puntos",
  armory:"armeria|buscar personaje|ver mi personaje|equipo 3d|3d|armory|character search|arsenal|buscar personagem",
  ranking:"ranking|rankings|clasificacion|clasificaciones|premios del mes|salon de la fama|top 10|leaderboard|leaderboards|hall of fame|monthly rewards|premiacao|classificacao",
  playtime:"horas|horas jugadas|tiempo jugado|played|time played|playtime|tempo jogado|horas jogadas",
  kills:"kills|bajas|honor|honorable kills|ranking pvp|abates|pvp kills|bajas de criaturas",
  server:"informacion|server|servidor|que es blackout|como es el reino|nivel maximo|level cap|what is blackout|tell me about the server|nivel maximo|o que e blackout|sobre o reino|expansion|que version|con que expansion puedo entrar|what game version|version del juego|qual versao",
  progress:"tiers|tier|progresion|legendarias|llaves|t35|mejorar equipo|progression|gear|legendary|keys|progressao|equipamento|chaves",
  classes:"clase|clases custom|hechizos|evocador|monje|demon hunter|cazador de demonios|monk|evoker|classes|spells|custom classes|feiticos|habilidades",
  pve:"pve|raid|raids|world bosses|wb|jefes|world boss|bosses|chefes|raides",
  pvp:"pvp|jugador contra jugador|arenas|combate entre jugadores|player versus player|battlegrounds|jogador contra jogador",
  paragon:"paragon|pasivas|passive token|tokens pasivos|pasivos|passivas",
  pass:"battle pass|battlepass|pase de batalla|passe de batalha",
  transmog:"transmog|tmog|morph|morphs|monturas|apariencias|mascotas|mounts|pets|druida|transfiguracao|montarias",
  rules:"reglas|reglamento|normas del servidor|normativa|rules|tos|terms|regras|regulamento",
  multibox:"multibox|multiboxing|multicuenta|varias cuentas|dos personajes|multiple accounts|two characters|duas contas",
  loot:"loot|ninja|botin|reparto|saque",
  behavior:"respeto|insultos|acoso|abuso|toxicidad|harassment|insults|respeito|assedio",
  fairplay:"exploit|hacks|trampas|wintrade|wintrading|afk pvp|cheating|trapaca",
  trade:"comercio|vender cuenta|comprar oro|vender oro|rmt|sell account|buy gold|vender conta",
  privacy:"datos privados|privacidad|privacy|personal information|privacidade",
  ban:"baneado|ban|baneo|sanciones|mute|unban|banned|banido|punicoes",
  discord:"discord|ayuda humana|hablar con un gm|staff|administrador|ticket|contactar|reportar un bug|support|talk to a gm|help desk|suporte|falar com gm|nao funcionou|sigue sin funcionar|still not working|ayuda del staff|donde esta discord|discord link|link de discord|invite discord|acceso a discord",
  greet:"hola|buenas|ayuda|menu|temas|quien eres|que puedes hacer|hola gnomo|hello|hi|help|start|what can you do|oi|ola|ajuda|saludos|aydua|como me ayudas|hey|who are you|que haces",
  thanks:"gracias|muchas gracias|hasta luego|adios|thanks|thank you|bye|obrigado|obrigada|valeu",
};

const moreExamples: Partial<Record<Topic,string>> = {
  connect:"как подключиться|как играть|как начать играть|come mi connetto|come giocare|come si entra|wie verbinde ich mich|wie kann ich spielen|wie fange ich an",
  fresh:"скачать игру|где скачать клиент|скачать wow|scaricare il gioco|scarica client|spiel herunterladen|client herunterladen",
  existing:"у меня есть wow|ho gia wow|ich habe wow schon",
  patch:"патчи|где скачать патчи|scaricare le patch|patches herunterladen",
  stuck:"не подключается|не заходит в игру|non si connette|verbindung fehlgeschlagen",
  register:"как создать аккаунт|регистрация|creare un account|registrazione|konto erstellen|registrierung",
  login:"не могу войти|вход|non riesco ad accedere|problemi di accesso|anmeldung fehlgeschlagen|kann mich nicht anmelden",
  recover:"забыл пароль|восстановить пароль|password dimenticata|recupero password|passwort vergessen|passwort zurucksetzen",
  donate:"донат|как задонатить|как сделать пожертвование|хочу поддержать сервер|come donare|voglio donare|donazioni|wie kann ich spenden|spenden",
  votes:"где голосовать|как проголосовать|голосовать|come votare|vota|wie stimme ich ab|abstimmen",
  coins:"где мои монеты|баланс|не получил монету|saldo voti|non ho ricevuto punti|keine punkte|guthaben",
  armory:"оружейная|мой персонаж|personaggi|cerca personaggio|charakter suchen",
  progress:"экипировка|как улучшить снаряжение|equipaggiamento|ausrustung",
  classes:"классы|заклинания|classi|incantesimi|klassen|zauber",
  server:"что такое blackout|уровень|информация о сервере|che cos e blackout|livello massimo|was ist blackout|maximale stufe",
  rules:"правила|regole|regeln", privacy:"конфиденциальность|datenschutz", ban:"бан|блокировка|gesperrt|bannato",
  pve:"боссы|рейды|boss mondiali|incursioni|weltbosse",pvp:"арена|арены|пвп|arene|schlachtfelder",
  discord:"поддержка|дискорд|assistenza|hilfe auf discord",
  greet:"привет|приветствую|помощь|здравствуй|ciao|salve|aiuto|hallo|hilfe|guten tag",
  thanks:"спасибо|пока|grazie|danke",
};

const frenchExamples: Partial<Record<Topic,string>> = {
  connect:"comment me connecter|comment jouer|comment rejoindre le serveur|comment installer wow",
  fresh:"télécharger le jeu|où télécharger le client|je n’ai pas le jeu", existing:"j’ai déjà le jeu|j’ai déjà installé wow",
  patch:"télécharger les correctifs|où trouver les patchs", addons:"quels addons installer",
  stuck:"bloqué à la connexion|le jeu ne se connecte pas", register:"comment créer un compte|inscription",
  recover:"mot de passe oublié|j’ai oublié mon mot de passe", login:"impossible de me connecter à mon compte",
  votes:"où voter|comment voter|voter", coins:"mes points de vote|il me manque une pièce|solde de votes",
  donate:"faire un don|comment faire un don|je veux faire un don", vip:"avantages vip|devenir vip",
  armory:"voir mon équipement|armurerie", classes:"sorts personnalisés", progress:"améliorer mon équipement",
  discord:"assistance discord|parler à un mj", greet:"salut|bonjour|aide|bonsoir", thanks:"merci beaucoup|au revoir",
};

const clean = (s:string) => s.slice(0,320).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").replace(/3[., ]3[., ]5/g,"335")
  .replace(/[^\p{L}0-9]+/gu," ").trim();
const fillers = new Set(("como donde cuando cuanto puedo puedes me mi la el los las se un una al a de del en para por con que " +
  "how can where do i the my to for is in you please what a o os da do em um uma quero eu " +
  "hola buenas quiero necesito dime quisiera favor saber blackout").split(" "));
function simplify(text:string){
  const words=clean(text).split(" ");
  const main=words.filter(w=>!fillers.has(w));
  return (main.length ? main : words).join(" ");
}

type Vector = Map<string,number>;
function features(text:string) {
  const values:Vector=new Map();
  for (const word of text.split(" ")) {
    if (!word) continue;
    values.set(word,1.35);
    const padded="^"+word+"$";
    for(let i=0;i+2<padded.length;i++) values.set("#"+padded.slice(i,i+3),1);
  }
  return values;
}

// Fit TF-IDF weights to this realm's own topics, entirely in browser memory.
function train() {
  const documents:Array<{id:Topic; vector:Vector}>=[];
  const idf:Vector=new Map();
  const exact=new Map<string,Topic>();
  for (const id of Object.keys(examples) as Topic[]) {
    const texts=new Set([...subjects[id],...examples[id]!.split("|"),...(moreExamples[id]?.split("|")??[]),...(frenchExamples[id]?.split("|")??[])].map(simplify));
    for (const text of texts) {
      if(!text) continue;
      exact.set(text,id);
      const vector=features(text);
      documents.push({id,vector});
      for (const f of vector.keys()) idf.set(f,(idf.get(f)??0)+1);
    }
  }
  for(const [f,n] of idf) idf.set(f,1+Math.log(documents.length/n));
  function weight(v:Vector) {
    let squares=0;
    for(const [f,n] of v){
      const value=n*(idf.get(f)??3);
      v.set(f,value);
      squares+=value**2;
    }
    const length=Math.sqrt(squares)||1;
    for (const [f,n] of v) v.set(f,n/length);
  }
  documents.forEach(d=>weight(d.vector));
  return (input:string, related:Topic[]):Topic=>{
    const text=simplify(input);
    const known=exact.get(text);
    if(known) return known;
    const query=features(text);
    weight(query);
    const neighbors=documents.map(({id,vector})=>{
      let score=0;
      for(const [f,n] of vector) score+=n*(query.get(f)??0);
      return {id,score};
    }).sort((a,b)=>b.score-a.score).slice(0,5);
    const votes=new Map<Topic,number>();
    for(const {score,id} of neighbors){
      if(score<.35)continue;
      votes.set(id,(votes.get(id)??0)+score**4*(related.includes(id)?1.28:1));
    }
    const winner=[...votes.entries()].sort((a,b)=>b[1]-a[1])[0];
    return winner && neighbors[0].score>=.42 ? winner[0] : "unknown";
  };
}
let classifier:ReturnType<typeof train>|undefined;

export function answerFor(input:string, last:Topic, related:Topic[]):Topic {
  if(/(?:пароль|код|passwort|kennwort|codice|password|mot de passe|code de vérification)\s*(?:[:=]|(?:ist|мой|это|è|est)\s+\S+)/iu.test(input))return "sensitive";
  if(/@|https?:|(?:password|contras[eé][nñ]a|senha|clave|codigo|token)\s*(?:[:=]|(?:is|es|é)\s+\S+)|\d{7,}/i.test(input))return "sensitive";
  const words=clean(input);
  if (/\b(realmlist|realm list|realmist|realmlis)\b/.test(words))return "realm";
  if (/\b(no tengo|nao tenho|i do not have|i don t have)\b.*\b(wow|juego|jogo|cliente|game|client)\b/.test(words))return "fresh";
  if (/\b(tengo|tenho|i have|i already have)\b.*\b(wow|cliente|game|client|juego instalado)\b/.test(words)
      && !/\b(error|problema|problem|issues)\b/.test(words))return "existing";
  if (/\b(error|falla|problema)\b.*\b(wow|juego|jogo|client|cliente)\b/.test(words))return "stuck";
  if (/\b(doanr|donra|dnoar|donar|donate|donations?|doar|doacao|donaciones?)\b/.test(words))return "donate";
  if (/\b(coencot|conecto|conectarme|conectar|connect)\b/.test(words) &&
      !/\b(no|nao|cannot|cant|can t|won t|unable|error|stuck|fail|fails|not)\b/.test(words))return "connect";
  if (/^(ya lo tengo instalado|ja tenho instalado|already installed)$/.test(words))return "existing";
  if(last==="connect"){
    if(/^(да|oui|ja|si|yes|sim|ya|tengo|i do|ja tenho|lo tengo|ya lo tengo|si lo tengo|instalado|ya lo tengo instalado)$/.test(words))return "existing";
    if(/^(нет|non|nein|no|nope|nao|no lo tengo|no tengo|i don t|todavia no|ainda nao)$/.test(words))return "fresh";
  }
  if(/^(et ensuite|y ahora|y luego|despues|siguiente|next|what next|e agora|depois)$/.test(words))return related[0]??"greet";
  if(/^(ca ne marche pas|no funciona|no va|doesn t work|nao funciona)$/.test(words)){
    if(last==="votes")return "coins";
    if(["connect","fresh","existing","patch","realm","addons"].includes(last))return "stuck";
    return "discord";
  }
  classifier??=train();
  return classifier(input,related);
}
