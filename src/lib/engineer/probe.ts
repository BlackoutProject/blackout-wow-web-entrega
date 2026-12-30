import type {RankingMetric} from "../rankings/protocol";

export type Board = Exclude<RankingMetric,"votes">;
export type Probe = {kind:"character"; name:string} | {kind:"board"; metric:Board; lifetime:boolean}
  | {kind:"status"|"askName"|"chooseBoard"};

const normal = (text:string)=>text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const allowedName = /^[\p{L}]{2,12}$/u;

// Only a single explicitly requested public character name or an allowlisted
// category can leave the chat. Never forward a transcript to a search service.
export function probeFor(message:string, last?:Probe):Probe | undefined {
  const clean=message.normalize("NFC").trim().replace(/^[¿¡]|[?!.,]+$/g,"").trim().replace(/\s+/g," ");
  const q=normal(clean);
  if(/парол|логин|почт|код подтверждения|passwort|kennwort|benutzername|codice|nome utente|mot de passe|identifiant|courriel|code de verification|compte/.test(q))return;
  if(/^(?:статус сервера|сервер работает|сервер онлайн|stato del server|stato reame|etat du serveur|serveur en ligne|le serveur est en ligne|etat du royaume|serverstatus|ist der server online)$/.test(q))return {kind:"status"};
  if(/@|https?:|\d{7,}|\b(clave|pass|codigo|password|token|key|contrasena|senha|email|correo|login|usuario|username|cuenta|account|conta)\b/.test(q))return;
  if(/^(?:estado|status|realm status|server status|estado del (?:server|reino|servidor)|status do (?:reino|servidor))$/.test(q)
    || /\b(server|servidor|reino|realm|blackout)\b/.test(q) && /\b(caido|caiu|funciona|abierto|aberto|open|up|on|off|fora|online|offline|linea|down|status|estado|conectado|disponible)\b/.test(q))return {kind:"status"};
  const board=last?.kind==="board"?last:undefined;
  const follow=board || last?.kind==="chooseBoard";
  const metric=/\b(pvp|jcj|jvj|honor|honneur|kills)\b|убийства|пвп/.test(q)?"pvp":
    /\b(criaturas?|creatures?|mobs?|pve|monstros?|monstruos?|kreaturen)\b|существ|мобов/.test(q)?"creatures":
    /\b(horas|tiempo|tempo|hours|time|playtime|played|temps de jeu|heures|spielzeit|ore)\b|время|часов/.test(q)?"playtime":undefined;
  if(/^(?:рейтинг|топ|rangliste|classifica|classifiche)(?: |$)/.test(q)&&!/(?:voti|stimmen|голос|20\d\d|прошл|scorso|letzt)/.test(q)){
    if(metric)return {kind:"board",metric,lifetime:/все время|gesamt|sempre|storica/.test(q)};
    return {kind:"chooseBoard"};
  }
  const total=/\b(historique|historico|historical|lifetime|all[ -]time|total|sempre|siempre|record)\b/.test(q);
  const month=/\b(mois|mensuel|month|mes|mensual|monthly|mensal)\b/.test(q);
  const ranking=/\b(top(?: ?(?:3|10))?|classements?|rankings?|clasificacion(?:es)?|classificac(?:ao|oes)|leaderboards?|lidera|leads?|lider|primero|primera|primeiro|first|ganando|ganhando|winning)\b/.test(q);
  if(!/\b(voto\w*|votes?|voting|votar|votantes|enero|diciembre|dezembro|january|december|pasado|passado|last|anterior|20\d\d)\b/.test(q)){
    if(metric && (ranking || total || month || follow && /^(?:(?:y|e|and) )?(pvp|pve|jcj|criaturas|mobs|horas|tempo|time|creatures|playtime)$/.test(q)))
      return {kind:"board",metric,lifetime:total || (!month && !!board?.lifetime)};
    if(board && (total || month) && q.split(" ").length<=5)return {...board,lifetime:total};
    if(/^(?:top|top 3|classements?|rankings?|clasificaciones|classificacoes|leaderboards?)$/.test(q))return {kind:"chooseBoard"};
  }
  if(/^(?:busca(?:r)?|ver|buscar (?:un )?(?:personaje|personagem)|busca (?:un )?(?:personaje|personagem)|find (?:a )?character|search character|personaje|personagem|character)$/.test(q))return {kind:"askName"};
  if(/^(?:персонаж|найти персонажа|personnage|chercher un personnage|trouver un personnage|cerca personaggio|personaggio|charakter suchen|charakter)$/.test(q))return {kind:"askName"};
  const words=clean.split(" ");
  const name=words.pop()??"";
  const prefix=normal(words.join(" "));
  if(!allowedName.test(name)||/^(?:wow|blackout|personaje|personagem|character|armory|armeria|arsenal|donar|donate|ayuda|help|ajuda|pvp|hola|hi|discord|votar|vote|conectar|gracias|thanks|obrigado|cancelar|cancel|vip|donor|server|servidor|reglas|rules|set|equipo|gear|error|gm|votos|votaciones|realmlist)$/.test(normal(name)))return;
  if(/^(?:найти персонажа|персонаж|оружейная|personnage|armurerie|cherche le personnage|cherche|equipement de|cerca personaggio|personaggio|charakter|suche charakter)$/.test(prefix) ||
     (!prefix && last?.kind==="askName" && !/^(?:помощь|привет|спасибо|отмена|голосовать|aiuto|hilfe|danke|grazie|ciao|abbrechen|annulla|merci|bonjour|annuler|aide|salut|voter)$/.test(q)) ||
     /^(?:(?:busca|buscar|buscame|ver|muestra|muestrame|procura|procurar|mostra|find|search|look up|show me)(?: (?:a|al|o|el|mi|my|meu|for))?(?: (?:personaje|personagem|pj|character|char))?|quien es|quem e|who is|personaje|personagem|character|armeria|arsenal|armory|equipo de|gear of|nivel de|que nivel tiene|what level is|qual o nivel de)$/.test(prefix) ||
     (last?.kind==="character" && /^(?:et|y|e|and)$/.test(prefix)))return {kind:"character",name};
}

export const rankingPath=(metric:Board,lifetime:boolean)=>"?category="+metric+(lifetime?"&scope=total":"");

export function probePath(query:Probe){
  if(query.kind==="status")return "/api/realm-status";
  if(query.kind==="board")return "/api/rankings"+rankingPath(query.metric,query.lifetime);
  if(query.kind==="character" && allowedName.test(query.name))return "/api/armory?search="+encodeURIComponent(query.name);
  return null;
}
